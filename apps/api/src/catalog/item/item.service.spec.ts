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
  const variantWhereAll = vi.fn().mockResolvedValue([]);
  const variantQuery = vi.fn();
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
        ItemVariant: {
          all: vi.fn().mockResolvedValue([]),
          where: vi.fn(() => ({ all: variantWhereAll })),
        },
        ProductReview: { all: vi.fn().mockResolvedValue([]) },
        MarketplaceOrder: { all: vi.fn().mockResolvedValue([]) },
        MarketplaceOrderItem: { all: vi.fn().mockResolvedValue([]) },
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
    transaction: vi.fn(
      async (callback: (tx: { query: typeof variantQuery }) => Promise<unknown>) =>
        callback({ query: variantQuery }),
    ),
  };
  const service = new ItemService(
    { client: clientMock } as unknown as PrismaService,
    {} as never,
    auditMock as unknown as AuditLogService,
  );

  beforeEach(() => {
    vi.clearAllMocks();
    variantWhereAll.mockResolvedValue([]);
    variantQuery.mockResolvedValue([{ stock: 6 }]);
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
      {
        ...petaviyoItem,
        categoryId: 'category-1',
        description: 'For cats',
        averageRating: null,
        reviewCount: 0,
        soldCount: 0,
        variants: [],
      },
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
      {
        ...merchantProduct,
        averageRating: null,
        reviewCount: 0,
        soldCount: 0,
        variants: [],
      },
      {
        ...activePetaviyoProduct,
        averageRating: null,
        reviewCount: 0,
        soldCount: 0,
        variants: [],
      },
    ]);
    await expect(service.findFeedCareItems()).resolves.toEqual([
      activePetaviyoProduct,
    ]);
  });

  it('uses active variant pricing and combined stock in catalog results', async () => {
    const variant = {
      id: 'variant-1',
      itemId: 'item-petaviyo',
      name: '500 gram',
      price: '3000',
      stock: 4,
      isActive: true,
    };
    clientMock.orm.public.Item.all.mockResolvedValue([
      { ...petaviyoItem, stock: 0 },
    ]);
    clientMock.orm.public.ItemVariant.all.mockResolvedValue([
      variant,
      { ...variant, id: 'inactive-variant', isActive: false, price: '1000' },
    ]);

    await expect(service.findAvailableProducts()).resolves.toEqual([
      {
        ...petaviyoItem,
        stock: 4,
        price: '3000',
        averageRating: null,
        reviewCount: 0,
        soldCount: 0,
        variants: [variant],
      },
    ]);
  });

  it('includes average rating and paid sales totals in marketplace results', async () => {
    clientMock.orm.public.Item.all.mockResolvedValue([
      { ...petaviyoItem, stock: 5 },
    ]);
    clientMock.orm.public.ProductReview.all.mockResolvedValue([
      { itemId: petaviyoItem.id, rating: 5 },
      { itemId: petaviyoItem.id, rating: 4 },
      { itemId: 'other-item', rating: 1 },
    ]);
    clientMock.orm.public.MarketplaceOrder.all.mockResolvedValue([
      { id: 'paid-order', status: 'PAID' },
      { id: 'pending-order', status: 'PENDING_PAYMENT' },
    ]);
    clientMock.orm.public.MarketplaceOrderItem.all.mockResolvedValue([
      { itemId: petaviyoItem.id, orderId: 'paid-order', quantity: 3 },
      { itemId: petaviyoItem.id, orderId: 'pending-order', quantity: 8 },
      { itemId: 'other-item', orderId: 'paid-order', quantity: 5 },
    ]);

    await expect(service.findAvailableProducts()).resolves.toMatchObject([
      { averageRating: 4.5, reviewCount: 2, soldCount: 3 },
    ]);
  });

  it('requires a valid active variant when a product has variants', async () => {
    const variant = {
      id: 'variant-1',
      itemId: item.id,
      name: '500 gram',
      price: '3500',
      stock: 2,
      isActive: true,
    };
    clientMock.orm.public.Item.first.mockResolvedValue({
      ...item,
      isActive: true,
      stock: 10,
    });
    variantWhereAll.mockResolvedValue([variant]);

    await expect(service.findPurchasableProduct(item.id)).rejects.toThrow(
      'Pilih varian produk terlebih dahulu.',
    );
    await expect(
      service.findPurchasableProduct(item.id, variant.id),
    ).resolves.toMatchObject({
      price: variant.price,
      stock: variant.stock,
      variant,
    });
    await expect(
      service.findPurchasableProduct(item.id, 'inactive-variant'),
    ).rejects.toThrow('Varian produk tidak tersedia.');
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

  it('adjusts variant stock atomically and audits the resulting quantity', async () => {
    const variant = {
      id: 'variant-1',
      itemId: item.id,
      name: '500 gram',
      price: '3500',
      stock: 5,
      isActive: true,
    };
    clientMock.orm.public.Item.first.mockResolvedValue(item);
    variantWhereAll.mockResolvedValue([variant]);

    await expect(
      service.adjustVariantStock(item.id, variant.id, 1),
    ).resolves.toMatchObject({ stock: 6 });
    expect(variantQuery).toHaveBeenCalledTimes(1);
    expect(clientMock.raw.sql.mock.calls[0][0].join('')).toContain(
      '"itemVariant"',
    );
    expect(auditMock.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'ITEM_VARIANT_STOCK_RESTOCKED',
        entityId: variant.id,
        oldValue: { itemId: item.id, stock: 5 },
        newValue: { itemId: item.id, stock: 6 },
      }),
      expect.any(Object),
    );
  });

  it('does not allow variant stock to be reduced below zero', async () => {
    const variant = {
      id: 'variant-1',
      itemId: item.id,
      name: '500 gram',
      price: '3500',
      stock: 0,
      isActive: true,
    };
    clientMock.orm.public.Item.first.mockResolvedValue(item);
    variantWhereAll.mockResolvedValue([variant]);
    variantQuery.mockResolvedValue([]);

    await expect(
      service.adjustVariantStock(item.id, variant.id, -1),
    ).rejects.toThrow(ConflictException);
    expect(clientMock.raw.sql.mock.calls[0][0].join('')).toContain(
      '"stock" >= $',
    );
  });

  it('reserves the requested quantity conditionally and rejects a lost race', async () => {
    clientMock.orm.public.Item.first.mockResolvedValue({
      ...petaviyoItem,
      stock: 1,
    });
    const tx = { execute: vi.fn().mockResolvedValue({ affectedRows: 0 }) };

    await expect(
      service.reserveFeedCareStock(item.id, tx as never, 3),
    ).rejects.toThrow(ConflictException);
    expect(clientMock.raw.sql).toHaveBeenCalled();
    expect(clientMock.raw.sql.mock.calls[0][0].join('')).toContain(
      '"ownerType" = \'PETHUB\'',
    );
    expect(clientMock.raw.sql.mock.calls[0]).toContain(3);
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
