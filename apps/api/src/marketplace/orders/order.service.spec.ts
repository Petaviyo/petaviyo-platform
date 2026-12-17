import { BadRequestException } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service.js';
import { AppLoggerService } from '../../common/logging/app-logger.service.js';
import { ItemService } from '../../catalog/item/item.service.js';
import { DonorService } from '../../feedcare/donor/donor.service.js';
import { CartService } from '../cart/cart.service.js';
import { MarketplaceOrderService } from './order.service.js';

describe('MarketplaceOrderService', () => {
  const product = {
    id: 'product-1',
    itemCode: 'ITM-1',
    name: 'Pet Carrier',
    price: '100.50',
    stock: 5,
    isActive: true,
    itemType: 'PRODUCT',
    ownerType: 'MERCHANT',
    ownerId: 'store-1',
  };
  let order: Record<string, unknown>;
  let payment: Record<string, unknown>;
  const createOrder = vi.fn();
  const createOrderItem = vi.fn();
  const createPayment = vi.fn();
  const query = vi.fn();
  const donorService = {
    findById: vi.fn().mockResolvedValue({
      id: 'buyer-1',
      name: 'Buyer',
      phone: '08123456789',
    }),
  };
  const itemService = {
    findPurchasableProduct: vi.fn().mockResolvedValue(product),
  };
  const cartService = {
    findSelectedItems: vi.fn(),
    removeSelectedItems: vi.fn(),
  };
  const tx = {
    orm: {
      public: {
        MarketplaceOrder: {
          create: createOrder,
          first: vi.fn(async () => order),
        },
        MarketplaceOrderItem: {
          create: createOrderItem,
          where: vi.fn(() => ({ all: vi.fn().mockResolvedValue([]) })),
        },
        MarketplacePayment: {
          create: createPayment,
          first: vi.fn(async () => payment),
          all: vi.fn().mockResolvedValue([]),
        },
      },
    },
    query,
  };
  const prismaClient = {
    orm: {
      public: { MarketplacePayment: { all: vi.fn().mockResolvedValue([]) } },
    },
    raw: {
      sql: vi.fn((strings: TemplateStringsArray, ...values: unknown[]) => {
        const plan = { strings, values };
        return { returnsRow: () => ({ build: () => plan }) };
      }),
    },
    transaction: vi.fn(
      async (callback: (context: typeof tx) => Promise<unknown>) =>
        callback(tx),
    ),
  };
  const service = new MarketplaceOrderService(
    { client: prismaClient } as unknown as PrismaService,
    donorService as unknown as DonorService,
    itemService as unknown as ItemService,
    cartService as unknown as CartService,
    { error: vi.fn() } as unknown as AppLoggerService,
  );

  beforeEach(() => {
    vi.clearAllMocks();
    order = {
      id: 'order-1',
      donorId: 'buyer-1',
      orderNumber: 'MP-20261207-ABC123',
      status: 'PENDING_PAYMENT',
      totalAmount: '213.00',
      createdAt: new Date().toISOString(),
    };
    payment = {
      id: 'payment-1',
      orderId: 'order-1',
      amount: '213.00',
      method: 'UNSELECTED',
      status: 'PENDING',
    };
    createOrder.mockImplementation(async (data: Record<string, unknown>) => {
      order = { ...order, ...data };
      return order;
    });
    createOrderItem.mockResolvedValue({});
    createPayment.mockResolvedValue(payment);
    query.mockResolvedValue([{ price: product.price }]);
  });

  it('creates a direct checkout with a price snapshot and reserves stock atomically', async () => {
    const result = await service.checkout('buyer-1', {
      recipientName: 'Buyer',
      phone: '08123456789',
      address: 'Jalan Mawar 1',
      city: 'Bandung',
      province: 'Jawa Barat',
      postalCode: '40111',
      courierCode: 'JNE_REG',
      items: [{ itemId: product.id, quantity: 2 }],
    });

    expect(createOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        donorId: 'buyer-1',
        subtotal: '201.00',
        shippingFee: '12000.00',
        totalAmount: '12201.00',
        status: 'PENDING_PAYMENT',
      }),
    );
    expect(createOrderItem).toHaveBeenCalledWith(
      expect.objectContaining({
        itemId: product.id,
        itemName: product.name,
        unitPrice: '100.50',
        quantity: 2,
        ownerId: 'store-1',
      }),
    );
    expect(createPayment).toHaveBeenCalledWith(
      expect.objectContaining({ amount: '12201.00', method: 'UNSELECTED' }),
    );
    expect(query.mock.calls[0][0].values).toContain(2);
    expect(result).toMatchObject({ id: 'order-1', totalAmount: '12201.00' });
  });

  it('reserves the selected variant and snapshots its price and name', async () => {
    itemService.findPurchasableProduct.mockResolvedValue({
      ...product,
      price: '45.25',
      stock: 4,
      variant: { id: 'variant-1', name: '500 gram' },
    });
    query.mockResolvedValue([{ price: '45.25', name: '500 gram' }]);

    await service.checkout('buyer-1', {
      recipientName: 'Buyer',
      phone: '08123456789',
      address: 'Jalan Mawar 1',
      city: 'Bandung',
      province: 'Jawa Barat',
      postalCode: '40111',
      courierCode: 'JNE_REG',
      items: [{ itemId: product.id, variantId: 'variant-1', quantity: 2 }],
    });

    expect(itemService.findPurchasableProduct).toHaveBeenCalledWith(
      product.id,
      'variant-1',
    );
    expect(query.mock.calls[0][0].strings.join('')).toContain('"itemVariant"');
    expect(query.mock.calls[0][0].values).toContain('variant-1');
    expect(createOrderItem).toHaveBeenCalledWith(
      expect.objectContaining({
        itemId: product.id,
        variantId: 'variant-1',
        variantName: '500 gram',
        unitPrice: '45.25',
        quantity: 2,
      }),
    );
  });

  it('rejects invalid courier and missing address before creating an order', async () => {
    const address = {
      recipientName: 'Buyer',
      phone: '08123456789',
      address: 'Jalan Mawar 1',
      city: 'Bandung',
      province: 'Jawa Barat',
      postalCode: '40111',
    };
    await expect(
      service.checkout('buyer-1', {
        ...address,
        courierCode: 'UNKNOWN',
        items: [{ itemId: product.id, quantity: 1 }],
      }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.checkout('buyer-1', {
        courierCode: 'JNE_REG',
        items: [{ itemId: product.id, quantity: 1 }],
      }),
    ).rejects.toThrow(BadRequestException);
    expect(createOrder).not.toHaveBeenCalled();
  });

  it('marks shipping options as dummy while returning their estimates and fees', () => {
    expect(service.getShippingOptions()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'JNE_REG',
          fee: '12000',
          isDummy: true,
        }),
      ]),
    );
  });
});
