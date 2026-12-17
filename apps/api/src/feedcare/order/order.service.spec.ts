import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AppLoggerService } from '../../common/logging/app-logger.service.js';
import { AuditLogService } from '../../common/logging/audit-log.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { DonorService } from '../donor/donor.service.js';
import { PaymentService } from '../payment/payment.service.js';
import { ItemService } from '../../catalog/item/item.service.js';
import { OrderService } from './order.service.js';

describe('OrderService', () => {
  let service: OrderService;

  // Order hanya boleh menyentuh tabel miliknya sendiri (FeedCareOrder).
  // Donor dan Payment diakses lewat service masing-masing; Item divalidasi
  // melalui ItemService dari Catalog.
  const orderUpdate = vi.fn();
  const orderWhereAll = vi.fn();
  const orderItemCreate = vi.fn();
  const orderItemWhereAll = vi.fn();
  const prismaMock = {
    client: {
      // transaction(fn) menjalankan fn dengan konteks yang sama (tanpa DB asli).
      transaction: vi.fn(async (fn: (tx: unknown) => unknown) =>
        fn(prismaMock.client),
      ),
      orm: {
        public: {
          FeedCareOrder: {
            first: vi.fn(),
            create: vi.fn(),
            where: vi.fn(() => ({ update: orderUpdate, all: orderWhereAll })),
          },
          FeedCareOrderItem: {
            create: orderItemCreate,
            where: vi.fn(() => ({ all: orderItemWhereAll })),
          },
          FeedCarePackage: { first: vi.fn() },
        },
      },
    },
  };

  const auditMock = { log: vi.fn() };
  const loggerMock = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  const donorMock = { findByPhone: vi.fn(), findById: vi.fn() };
  const paymentMock = {
    createForOrder: vi.fn(),
    findVerificationQueue: vi.fn(),
    findForOrder: vi.fn(),
    findExpiredBefore: vi.fn(),
    expireIfDue: vi.fn(),
    verify: vi.fn(),
  };
  const itemMock = {
    findOne: vi.fn(),
    reserveFeedCareStock: vi.fn(),
    releaseFeedCareStock: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    orderItemWhereAll.mockResolvedValue([]);
    orderItemCreate.mockResolvedValue({});

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrderService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: AppLoggerService, useValue: loggerMock },
        { provide: AuditLogService, useValue: auditMock },
        { provide: DonorService, useValue: donorMock },
        { provide: PaymentService, useValue: paymentMock },
        { provide: ItemService, useValue: itemMock },
      ],
    }).compile();

    service = module.get<OrderService>(OrderService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('returns verification queue entries with their order and buyer details', async () => {
    const payment = {
      id: 'payment-1',
      orderId: 'order-1',
      amount: '25000',
      method: 'BANK_TRANSFER:BRI',
      paidAmount: '25000',
      proofUrl: '/uploads/payment-proofs/proof.png',
      updatedAt: '2026-11-27T00:00:00.000Z',
    };
    const order = {
      id: 'order-1',
      orderNumber: 'FC-20261127-ABC123',
      donorId: 'donor-1',
      itemId: 'item-1',
      quantity: 1,
      totalAmount: '25000',
    };
    paymentMock.findVerificationQueue.mockResolvedValue([payment]);
    prismaMock.client.orm.public.FeedCareOrder.first.mockResolvedValue(order);
    donorMock.findById.mockResolvedValue({
      name: 'Pembeli',
      email: 'buyer@example.com',
      phone: '081234567890',
    });

    await expect(service.findPaymentsForVerification()).resolves.toEqual([
      {
        id: 'payment-1',
        orderId: 'order-1',
        orderNumber: 'FC-20261127-ABC123',
        totalAmount: '25000',
        quantity: 1,
        itemId: 'item-1',
        buyer: {
          name: 'Pembeli',
          email: 'buyer@example.com',
          phone: '081234567890',
        },
        method: 'BANK_TRANSFER:BRI',
        paymentAmount: '25000',
        paidAmount: '25000',
        proofUrl: '/uploads/payment-proofs/proof.png',
        submittedAt: '2026-11-27T00:00:00.000Z',
      },
    ]);
  });

  it('returns a member order history with payment and item details', async () => {
    const order = {
      id: 'order-1',
      orderNumber: 'FC-20261203-ABC123',
      donorId: 'donor-1',
      packageId: null,
      itemId: 'item-1',
      quantity: 2,
      totalAmount: '25000',
      status: 'PAID',
      createdAt: '2026-12-03T08:00:00.000Z',
    };
    orderWhereAll.mockResolvedValue([order]);
    paymentMock.findForOrder.mockResolvedValue({
      status: 'PAID',
      verifiedAt: '2026-12-03T09:00:00.000Z',
      rejectionReason: null,
    });
    itemMock.findOne.mockResolvedValue({ name: 'Pakan Kucing' });

    await expect(service.findForDonor('donor-1')).resolves.toEqual([
      {
        id: 'order-1',
        orderNumber: 'FC-20261203-ABC123',
        itemName: 'Pakan Kucing',
        quantity: 2,
        totalAmount: '25000',
        status: 'PAID',
        createdAt: '2026-12-03T08:00:00.000Z',
        paymentStatus: 'PAID',
        paymentVerifiedAt: '2026-12-03T09:00:00.000Z',
        paymentRejectionReason: null,
        distribution: null,
      },
    ]);
    expect(
      prismaMock.client.orm.public.FeedCareOrder.where,
    ).toHaveBeenCalledWith({ donorId: 'donor-1' });
    expect(paymentMock.findForOrder).toHaveBeenCalledWith('order-1');
  });

  describe('create', () => {
    const itemData = {
      id: 'item-1',
      isActive: true,
      isFeedCareEligible: true,
      itemType: 'PRODUCT',
      price: '250000',
    };
    const createdOrder = {
      id: 'order-1',
      orderNumber: 'FC-20261004-ABC123',
      donorId: 'donor-1',
      packageId: null,
      itemId: 'item-1',
      quantity: 1,
      mealsPurchased: null,
      totalAmount: '250000',
      status: 'PENDING',
    };

    it('should create an order and initialize payment with the order amount', async () => {
      donorMock.findByPhone.mockResolvedValue({ id: 'donor-1' });
      itemMock.reserveFeedCareStock.mockResolvedValue(itemData);
      prismaMock.client.orm.public.FeedCareOrder.create.mockResolvedValue(
        createdOrder,
      );

      const result = await service.create({
        phone: '628123456789',
        itemId: 'item-1',
      });

      expect(donorMock.findByPhone).toHaveBeenCalledWith('628123456789');
      expect(itemMock.reserveFeedCareStock).toHaveBeenCalledWith(
        'item-1',
        prismaMock.client,
        1,
      );
      expect(
        prismaMock.client.orm.public.FeedCareOrder.create,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          orderNumber: expect.stringMatching(/^FC-\d{8}-[A-Z0-9]+$/),
          donorId: 'donor-1',
          packageId: null,
          itemId: 'item-1',
          quantity: 1,
          mealsPurchased: null,
          totalAmount: '250000',
          status: 'PENDING',
        }),
      );
      // Payment dibuat dalam transaksi yang sama dengan order (argumen ke-3).
      expect(paymentMock.createForOrder).toHaveBeenCalledWith(
        'order-1',
        '250000',
        prismaMock.client,
        'QRIS',
      );
      expect(prismaMock.client.transaction).toHaveBeenCalledTimes(1);
      expect(result).toEqual(createdOrder);
    });

    it('creates an order from an eligible catalog item at its decimal price', async () => {
      donorMock.findByPhone.mockResolvedValue({ id: 'donor-1' });
      itemMock.reserveFeedCareStock.mockResolvedValue({
        id: 'item-1',
        price: '12500.50',
      });
      const itemOrder = {
        id: 'order-item-1',
        totalAmount: '12500.50',
      };
      prismaMock.client.orm.public.FeedCareOrder.create.mockResolvedValue(
        itemOrder,
      );

      await service.create({ phone: '628123456789', itemId: 'item-1' });

      expect(itemMock.reserveFeedCareStock).toHaveBeenCalledWith(
        'item-1',
        prismaMock.client,
        1,
      );
      expect(
        prismaMock.client.orm.public.FeedCareOrder.create,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          itemId: 'item-1',
          packageId: null,
          mealsPurchased: null,
          totalAmount: '12500.50',
        }),
      );
      expect(paymentMock.createForOrder).toHaveBeenCalledWith(
        'order-item-1',
        '12500.50',
        prismaMock.client,
        'QRIS',
      );
    });

    it('creates one payment for multiple products and their quantities', async () => {
      donorMock.findByPhone.mockResolvedValue({ id: 'donor-1' });
      itemMock.reserveFeedCareStock.mockImplementation(
        async (itemId: string) => ({
          id: itemId,
          name: itemId === 'item-1' ? 'Pakan Kucing' : 'Pasir Kucing',
          price: itemId === 'item-1' ? '25000' : '12500.50',
        }),
      );
      prismaMock.client.orm.public.FeedCareOrder.create.mockResolvedValue({
        ...createdOrder,
        itemId: null,
        quantity: 5,
        totalAmount: '87501.50',
      });

      const order = await service.create({
        phone: '628123456789',
        items: [
          { itemId: 'item-1', quantity: 2 },
          { itemId: 'item-2', quantity: 3 },
        ],
      });

      expect(itemMock.reserveFeedCareStock).toHaveBeenNthCalledWith(
        1,
        'item-1',
        prismaMock.client,
        2,
      );
      expect(itemMock.reserveFeedCareStock).toHaveBeenNthCalledWith(
        2,
        'item-2',
        prismaMock.client,
        3,
      );
      expect(
        prismaMock.client.orm.public.FeedCareOrder.create,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          itemId: null,
          quantity: 5,
          totalAmount: '87501.50',
        }),
      );
      expect(orderItemCreate).toHaveBeenCalledTimes(2);
      expect(orderItemCreate).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          itemId: 'item-1',
          itemName: 'Pakan Kucing',
          quantity: 2,
          unitPrice: '25000',
        }),
      );
      expect(paymentMock.createForOrder).toHaveBeenCalledTimes(1);
      expect(paymentMock.createForOrder).toHaveBeenCalledWith(
        createdOrder.id,
        '87501.50',
        prismaMock.client,
        'QRIS',
      );
      expect(order).toEqual(
        expect.objectContaining({ itemId: null, quantity: 5 }),
      );
    });

    it('creates a bank transfer payment with the selected bank', async () => {
      donorMock.findByPhone.mockResolvedValue({ id: 'donor-1' });
      itemMock.reserveFeedCareStock.mockResolvedValue(itemData);
      prismaMock.client.orm.public.FeedCareOrder.create.mockResolvedValue(
        createdOrder,
      );

      await service.create({
        phone: '628123456789',
        itemId: 'item-1',
        paymentMethod: 'BANK_TRANSFER',
        bank: 'bca',
      });

      expect(paymentMock.createForOrder).toHaveBeenCalledWith(
        'order-1',
        '250000',
        prismaMock.client,
        'BANK_TRANSFER:BCA',
      );
    });

    it('rejects bank transfers without a supported bank', async () => {
      await expect(
        service.create({
          phone: '628123456789',
          itemId: 'item-1',
          paymentMethod: 'BANK_TRANSFER',
        }),
      ).rejects.toThrow('Pilih bank yang tersedia');
      expect(donorMock.findByPhone).not.toHaveBeenCalled();
    });

    it('should retry with a new order number when the number collides', async () => {
      donorMock.findByPhone.mockResolvedValue({ id: 'donor-1' });
      itemMock.reserveFeedCareStock.mockResolvedValue(itemData);
      prismaMock.client.orm.public.FeedCareOrder.create
        .mockRejectedValueOnce({
          sqlState: '23505',
          constraint: 'feedCareOrder_orderNumber_key',
        })
        .mockResolvedValueOnce(createdOrder);

      const result = await service.create({
        phone: '628123456789',
        itemId: 'item-1',
      });

      expect(
        prismaMock.client.orm.public.FeedCareOrder.create,
      ).toHaveBeenCalledTimes(2);
      expect(result).toEqual(createdOrder);
    });

    it('should not retry on errors other than an order number collision', async () => {
      donorMock.findByPhone.mockResolvedValue({ id: 'donor-1' });
      itemMock.reserveFeedCareStock.mockResolvedValue(itemData);
      prismaMock.client.orm.public.FeedCareOrder.create.mockRejectedValue(
        new Error('koneksi putus'),
      );

      await expect(
        service.create({ phone: '628123456789', itemId: 'item-1' }),
      ).rejects.toThrow('koneksi putus');

      expect(
        prismaMock.client.orm.public.FeedCareOrder.create,
      ).toHaveBeenCalledTimes(1);
    });

    it('should give up after repeated collisions', async () => {
      donorMock.findByPhone.mockResolvedValue({ id: 'donor-1' });
      itemMock.reserveFeedCareStock.mockResolvedValue(itemData);
      prismaMock.client.orm.public.FeedCareOrder.create.mockRejectedValue({
        sqlState: '23505',
        constraint: 'feedCareOrder_orderNumber_key',
      });

      await expect(
        service.create({ phone: '628123456789', itemId: 'item-1' }),
      ).rejects.toMatchObject({ sqlState: '23505' });

      expect(
        prismaMock.client.orm.public.FeedCareOrder.create,
      ).toHaveBeenCalledTimes(5);
    });

    it('should reject order creation when donor does not exist', async () => {
      donorMock.findByPhone.mockResolvedValue(null);

      await expect(
        service.create({ phone: '628123456789', itemId: 'item-1' }),
      ).rejects.toThrow(NotFoundException);

      expect(itemMock.reserveFeedCareStock).not.toHaveBeenCalled();
      expect(
        prismaMock.client.orm.public.FeedCareOrder.create,
      ).not.toHaveBeenCalled();
    });

    it('should not create an order when the Item is not available for FeedCare', async () => {
      donorMock.findByPhone.mockResolvedValue({ id: 'donor-1' });
      itemMock.reserveFeedCareStock.mockRejectedValue(
        new NotFoundException(
          'Item FeedCare tidak ditemukan atau tidak tersedia.',
        ),
      );

      await expect(
        service.create({ phone: '628123456789', itemId: 'item-1' }),
      ).rejects.toThrow('tidak tersedia');

      expect(
        prismaMock.client.orm.public.FeedCareOrder.create,
      ).not.toHaveBeenCalled();
      expect(paymentMock.createForOrder).not.toHaveBeenCalled();
    });
  });

  describe('findById', () => {
    it('should throw NotFoundException when order does not exist', async () => {
      prismaMock.client.orm.public.FeedCareOrder.first.mockResolvedValue(null);

      await expect(service.findById('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('expireUnpaidOrders', () => {
    it('fails expired orders and restores their reserved stock atomically', async () => {
      const now = new Date('2026-11-26T15:00:00.000Z');
      paymentMock.findExpiredBefore.mockResolvedValue([
        {
          id: 'payment-1',
          orderId: 'order-1',
          status: 'PENDING',
        },
      ]);
      paymentMock.expireIfDue.mockResolvedValue({
        id: 'payment-1',
        orderId: 'order-1',
        status: 'FAILED',
      });
      prismaMock.client.orm.public.FeedCareOrder.first.mockResolvedValue({
        id: 'order-1',
        status: 'PENDING',
        itemId: 'item-1',
        quantity: 1,
      });
      orderUpdate.mockResolvedValue({ id: 'order-1', status: 'FAILED' });

      await service.expireUnpaidOrders(now);

      expect(paymentMock.findExpiredBefore).toHaveBeenCalledWith(
        new Date('2026-11-26T14:50:00.000Z'),
      );
      expect(paymentMock.expireIfDue).toHaveBeenCalledWith(
        'order-1',
        new Date('2026-11-26T14:50:00.000Z'),
        prismaMock.client,
      );
      expect(itemMock.releaseFeedCareStock).toHaveBeenCalledWith(
        'item-1',
        1,
        prismaMock.client,
      );
      expect(orderUpdate).toHaveBeenCalledWith({ status: 'FAILED' });
      expect(auditMock.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'FEEDCARE_PAYMENT_EXPIRED',
          entityId: 'payment-1',
          newValue: {
            status: 'FAILED',
            orderId: 'order-1',
            stockRestored: true,
          },
        }),
        prismaMock.client,
      );
    });

    it('does not restore stock if the payment is no longer eligible to expire', async () => {
      paymentMock.findExpiredBefore.mockResolvedValue([
        { id: 'payment-1', orderId: 'order-1', status: 'PENDING' },
      ]);
      paymentMock.expireIfDue.mockResolvedValue(null);

      await service.expireUnpaidOrders(new Date('2026-11-26T15:00:00.000Z'));

      expect(itemMock.releaseFeedCareStock).not.toHaveBeenCalled();
      expect(orderUpdate).not.toHaveBeenCalled();
      expect(auditMock.log).not.toHaveBeenCalled();
    });

    it('restores every item quantity when a multi-item payment expires', async () => {
      paymentMock.findExpiredBefore.mockResolvedValue([
        { id: 'payment-1', orderId: 'order-1', status: 'PENDING' },
      ]);
      paymentMock.expireIfDue.mockResolvedValue({
        id: 'payment-1',
        orderId: 'order-1',
      });
      prismaMock.client.orm.public.FeedCareOrder.first.mockResolvedValue({
        id: 'order-1',
        status: 'PENDING',
        itemId: null,
        quantity: 5,
      });
      orderItemWhereAll.mockResolvedValue([
        { itemId: 'item-1', quantity: 2 },
        { itemId: 'item-2', quantity: 3 },
      ]);
      orderUpdate.mockResolvedValue({ id: 'order-1', status: 'FAILED' });

      await service.expireUnpaidOrders(new Date('2026-11-26T15:00:00.000Z'));

      expect(itemMock.releaseFeedCareStock).toHaveBeenNthCalledWith(
        1,
        'item-1',
        2,
        prismaMock.client,
      );
      expect(itemMock.releaseFeedCareStock).toHaveBeenNthCalledWith(
        2,
        'item-2',
        3,
        prismaMock.client,
      );
    });
  });

  describe('ensurePayment', () => {
    it('should create the payment using the order total', async () => {
      prismaMock.client.orm.public.FeedCareOrder.first.mockResolvedValue({
        id: 'order-1',
        totalAmount: 100000,
      });
      paymentMock.createForOrder.mockResolvedValue({ id: 'payment-1' });

      await service.ensurePayment('order-1');

      expect(paymentMock.createForOrder).toHaveBeenCalledWith(
        'order-1',
        100000,
      );
    });
  });

  describe('verifyPayment', () => {
    it('should verify the payment, then mark the order as PAID', async () => {
      prismaMock.client.orm.public.FeedCareOrder.first.mockResolvedValue({
        id: 'order-1',
      });
      paymentMock.verify.mockResolvedValue({ id: 'payment-1', status: 'PAID' });
      orderUpdate.mockResolvedValue({ id: 'order-1', status: 'PAID' });

      const result = await service.verifyPayment('order-1');

      // Semua langkah memakai transaksi yang sama (tx = prismaMock.client).
      expect(paymentMock.verify).toHaveBeenCalledWith(
        'order-1',
        prismaMock.client,
      );
      expect(orderUpdate).toHaveBeenCalledWith({ status: 'PAID' });
      expect(auditMock.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'FEEDCARE_PAYMENT_VERIFIED',
          entityId: 'payment-1',
        }),
        prismaMock.client,
      );
      expect(result).toEqual({ id: 'payment-1', status: 'PAID' });
    });

    it('should not touch the order when the payment cannot be verified', async () => {
      prismaMock.client.orm.public.FeedCareOrder.first.mockResolvedValue({
        id: 'order-1',
      });
      paymentMock.verify.mockRejectedValue(new Error('belum VERIFYING'));

      await expect(service.verifyPayment('order-1')).rejects.toThrow(
        'belum VERIFYING',
      );

      expect(orderUpdate).not.toHaveBeenCalled();
      expect(auditMock.log).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException for an unknown order', async () => {
      prismaMock.client.orm.public.FeedCareOrder.first.mockResolvedValue(null);

      await expect(service.verifyPayment('missing')).rejects.toThrow(
        NotFoundException,
      );
      expect(paymentMock.verify).not.toHaveBeenCalled();
    });
  });
});
