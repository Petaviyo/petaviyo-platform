import { BadRequestException, ConflictException } from '@nestjs/common';

import { AuditLogService } from '../../common/logging/audit-log.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ItemService } from './item.service.js';

describe('ItemService stock management', () => {
  const item = {
    id: 'item-1',
    itemCode: 'ITM-1',
    name: 'Kibble',
    itemType: 'PRODUCT',
    price: '5000',
    stock: 0,
    isActive: true,
    isFeedCareEligible: true,
    ownerType: 'MERCHANT',
    ownerId: 'store-1',
  };
  const petaviyoItem = {
    ...item,
    id: 'item-petaviyo',
    isFeedCareEligible: false,
    ownerType: 'PETHUB',
    ownerId: null,
  };

  const itemUpdate = vi.fn();
  const auditMock = { log: vi.fn() };
  const clientMock = {
    orm: {
      public: {
        Item: {
          all: vi.fn(),
          first: vi.fn(),
          where: vi.fn(() => ({ update: itemUpdate })),
        },
        ItemSpecification: { all: vi.fn().mockResolvedValue([]) },
      },
    },
    raw: {
      sql: vi.fn((strings: TemplateStringsArray, ...values: unknown[]) => {
        const plan = { strings, values };
        return {
          affectedCount: () => ({ build: () => plan }),
          returnsRow: () => ({ build: () => plan }),
        };
      }),
    },
  };
  const service = new ItemService(
    { client: clientMock } as unknown as PrismaService,
    {} as never,
    auditMock as unknown as AuditLogService,
  );

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists only active Petaviyo products in FeedCare, regardless of the legacy flag', async () => {
    clientMock.orm.public.Item.all.mockResolvedValue([
      item,
      petaviyoItem,
      { ...petaviyoItem, id: 'inactive', isActive: false },
      { ...petaviyoItem, id: 'service', itemType: 'SERVICE' },
    ]);

    await expect(service.findFeedCareItems()).resolves.toEqual([petaviyoItem]);
  });

  it('does not resolve merchant-owned items as FeedCare items', async () => {
    clientMock.orm.public.Item.first.mockResolvedValue(item);

    await expect(service.findFeedCareItemById(item.id)).rejects.toThrow(
      'Item FeedCare tidak ditemukan atau tidak tersedia.',
    );
  });

  it('filters marketplace products by category and case-insensitive search', async () => {
    clientMock.orm.public.Item.all.mockResolvedValue([
      { ...petaviyoItem, categoryId: 'category-1', description: 'For cats' },
      { ...item, categoryId: 'category-2' },
      {
        ...petaviyoItem,
        id: 'inactive',
        categoryId: 'category-1',
        isActive: false,
      },
    ]);

    await expect(
      service.findAvailableProducts({
        categoryId: 'category-1',
        search: 'KIBBLE',
      }),
    ).resolves.toEqual([
      { ...petaviyoItem, categoryId: 'category-1', description: 'For cats' },
    ]);
  });

  it('keeps marketplace owner-agnostic while FeedCare filters to Petaviyo', async () => {
    const merchantProduct = {
      ...item,
      id: 'merchant-product',
      isActive: true,
      stock: 3,
    };
    const activePetaviyoProduct = {
      ...petaviyoItem,
      id: 'petaviyo-product',
      stock: 3,
    };
    clientMock.orm.public.Item.all.mockResolvedValue([
      merchantProduct,
      activePetaviyoProduct,
    ]);

    await expect(service.findAvailableProducts()).resolves.toEqual([
      merchantProduct,
      activePetaviyoProduct,
    ]);
    await expect(service.findFeedCareItems()).resolves.toEqual([
      activePetaviyoProduct,
    ]);
  });

  it('updates stock to zero and records the change', async () => {
    clientMock.orm.public.Item.first.mockResolvedValue(item);
    itemUpdate.mockResolvedValue({ ...item, stock: 0 });

    await expect(service.updateStock(item.id, 0)).resolves.toMatchObject({
      stock: 0,
    });
    expect(itemUpdate).toHaveBeenCalledWith({ stock: 0 });
    expect(auditMock.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'ITEM_STOCK_UPDATED',
        oldValue: { stock: 0 },
        newValue: { stock: 0 },
      }),
    );
  });

  it('rejects negative or fractional stock quantities', async () => {
    await expect(service.updateStock(item.id, -1)).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.updateStock(item.id, 1.5)).rejects.toThrow(
      BadRequestException,
    );
    expect(clientMock.orm.public.Item.first).not.toHaveBeenCalled();
  });

  it('reserves one unit with a conditional update and rejects a lost race', async () => {
    clientMock.orm.public.Item.first.mockResolvedValue({
      ...petaviyoItem,
      stock: 1,
    });
    const tx = { execute: vi.fn().mockResolvedValue({ affectedRows: 0 }) };

    await expect(
      service.reserveFeedCareStock(item.id, tx as never),
    ).rejects.toThrow(ConflictException);
    expect(clientMock.raw.sql).toHaveBeenCalled();
    expect(clientMock.raw.sql.mock.calls[0][0].join('')).toContain(
      '"ownerType" = \'PETHUB\'',
    );
    expect(tx.execute).toHaveBeenCalledTimes(1);
  });

  it('restores reserved stock and records the change in the transaction', async () => {
    const tx = { query: vi.fn().mockResolvedValue([{ stock: 4 }]) };

    await expect(
      service.releaseFeedCareStock(item.id, 2, tx as never),
    ).resolves.toBe(4);
    expect(tx.query).toHaveBeenCalledTimes(1);
    expect(auditMock.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'ITEM_STOCK_RESTORED',
        entityId: item.id,
        oldValue: { stock: 2 },
        newValue: { stock: 4 },
      }),
      tx,
    );
  });
});
