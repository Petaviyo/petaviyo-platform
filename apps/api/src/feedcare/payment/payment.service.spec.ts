import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuditLogService } from '../../common/logging/audit-log.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { transitionPayment } from './payment-state.js';
import { PaymentService } from './payment.service.js';

// transitionPayment menjalankan SQL asli; di unit test cukup kita mock hasilnya
// (true = satu baris berhasil diubah). Perilaku SQL-nya diuji di test integrasi.
vi.mock('./payment-state.js', () => ({ transitionPayment: vi.fn() }));

describe('PaymentService', () => {
  let service: PaymentService;
  let prismaMock: any;
  const auditMock = { log: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();

    prismaMock = {
      client: {
        // transaction(fn) menjalankan fn dengan konteks yang sama (tanpa DB asli).
        transaction: vi.fn(async (fn: (tx: unknown) => unknown) =>
          fn(prismaMock.client),
        ),
        orm: {
          public: {
            Payment: {
              all: vi.fn(),
              first: vi.fn(),
              create: vi.fn(),
              where: vi.fn(),
            },
          },
        },
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentService,
        {
          provide: PrismaService,
          useValue: prismaMock,
        },
        { provide: AuditLogService, useValue: auditMock },
      ],
    }).compile();

    service = module.get<PaymentService>(PaymentService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('returns only payments awaiting verification, newest first', async () => {
    const earlier = {
      id: 'payment-early',
      status: 'VERIFYING',
      updatedAt: '2026-11-26T09:00:00.000Z',
    };
    const later = {
      id: 'payment-late',
      status: 'VERIFYING',
      updatedAt: '2026-11-26T10:00:00.000Z',
    };
    prismaMock.client.orm.public.Payment.all.mockResolvedValue([
      earlier,
      { id: 'payment-pending', status: 'PENDING' },
      later,
    ]);

    await expect(service.findVerificationQueue()).resolves.toEqual([
      later,
      earlier,
    ]);
  });

  describe('submitProof', () => {
    const payment = {
      id: 'payment-123',
      orderId: 'order-123',
      amount: 50000,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    it('should submit valid proof and set status to VERIFYING', async () => {
      prismaMock.client.orm.public.Payment.first
        .mockResolvedValueOnce(payment)
        .mockResolvedValueOnce({
          ...payment,
          paidAmount: '50000',
          proofUrl: 'https://example.com/proof.jpg',
          rejectionReason: null,
          status: 'VERIFYING',
        });
      vi.mocked(transitionPayment).mockResolvedValue(true);

      const result = await service.submitProof(
        'order-123',
        '  https://example.com/proof.jpg  ',
      );

      expect(result.status).toBe('VERIFYING');
      expect(transitionPayment).toHaveBeenCalledWith(
        prismaMock.client,
        'payment-123',
        'PENDING',
        {
          paidAmount: '50000',
          proofUrl: 'https://example.com/proof.jpg',
          rejectionReason: null,
          status: 'VERIFYING',
        },
      );
    });

    it('should reject zero or negative payment amounts', async () => {
      prismaMock.client.orm.public.Payment.first.mockResolvedValue(payment);

      await expect(
        service.submitProof(
          'order-123',
          'https://example.com/proof.jpg',
          0,
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.submitProof(
          'order-123',
          'https://example.com/proof.jpg',
          -1000,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject an empty proof URL', async () => {
      prismaMock.client.orm.public.Payment.first.mockResolvedValue(payment);

      await expect(
        service.submitProof('order-123', '   '),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject payment statuses other than PENDING or REJECTED', async () => {
      prismaMock.client.orm.public.Payment.first.mockResolvedValue({
        ...payment,
        status: 'PAID',
      });

      await expect(
        service.submitProof(
          'order-123',
          'https://example.com/proof.jpg',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should not accept proof after the payment deadline', async () => {
      prismaMock.client.orm.public.Payment.first.mockResolvedValue({
        ...payment,
        createdAt: new Date(Date.now() - 11 * 60 * 1000).toISOString(),
      });

      await expect(
        service.submitProof(
          'order-123',
          'https://example.com/proof.jpg',
        ),
      ).rejects.toThrow('Waktu pembayaran habis');
      expect(transitionPayment).not.toHaveBeenCalled();
    });

    it('should allow resubmission when payment status is REJECTED', async () => {
      prismaMock.client.orm.public.Payment.first
        .mockResolvedValueOnce({
          ...payment,
          status: 'REJECTED',
        })
        .mockResolvedValueOnce({
          ...payment,
          status: 'VERIFYING',
        });
      vi.mocked(transitionPayment).mockResolvedValue(true);

      await service.submitProof(
        'order-123',
        'https://example.com/proof.jpg',
      );

      expect(transitionPayment).toHaveBeenCalledWith(
        prismaMock.client,
        'payment-123',
        'REJECTED',
        expect.objectContaining({
          paidAmount: '50000',
          status: 'VERIFYING',
        }),
      );
    });

    it('rejects a submitted amount that differs from the system amount', async () => {
      prismaMock.client.orm.public.Payment.first.mockResolvedValue(payment);

      await expect(
        service.submitProof(
          'order-123',
          'https://example.com/proof.jpg',
          49000,
        ),
      ).rejects.toThrow('Nominal pembayaran harus sesuai');
      expect(transitionPayment).not.toHaveBeenCalled();
    });
  });

  describe('expiry', () => {
    it('returns only pending or rejected payments past their current deadline', async () => {
      const cutoff = new Date('2026-11-26T14:50:00.000Z');
      prismaMock.client.orm.public.Payment.all.mockResolvedValue([
        {
          id: 'pending-expired',
          orderId: 'order-1',
          status: 'PENDING',
          createdAt: '2026-11-26T14:49:59.000Z',
          updatedAt: '2026-11-26T14:49:59.000Z',
        },
        {
          id: 'rejected-expired',
          orderId: 'order-2',
          status: 'REJECTED',
          createdAt: '2026-11-26T14:00:00.000Z',
          updatedAt: '2026-11-26T14:49:59.000Z',
        },
        {
          id: 'rejected-recent',
          orderId: 'order-3',
          status: 'REJECTED',
          createdAt: '2026-11-26T14:00:00.000Z',
          updatedAt: '2026-11-26T14:55:00.000Z',
        },
        {
          id: 'verifying',
          orderId: 'order-4',
          status: 'VERIFYING',
          createdAt: '2026-11-26T14:00:00.000Z',
          updatedAt: '2026-11-26T14:00:00.000Z',
        },
      ]);

      await expect(service.findExpiredBefore(cutoff)).resolves.toEqual([
        { id: 'pending-expired', orderId: 'order-1', status: 'PENDING' },
        { id: 'rejected-expired', orderId: 'order-2', status: 'REJECTED' },
      ]);
    });

    it('transitions an overdue payment to FAILED conditionally', async () => {
      const cutoff = new Date('2026-11-26T15:00:00.000Z');
      const expiredPayment = {
        id: 'payment-1',
        orderId: 'order-1',
        status: 'PENDING',
        createdAt: '2026-11-26T14:49:00.000Z',
      };
      prismaMock.client.orm.public.Payment.first.mockResolvedValue(
        expiredPayment,
      );
      vi.mocked(transitionPayment).mockResolvedValue(true);

      await expect(
        service.expireIfDue('order-1', cutoff, prismaMock.client),
      ).resolves.toMatchObject({ status: 'FAILED' });
      expect(transitionPayment).toHaveBeenCalledWith(
        prismaMock.client,
        'payment-1',
        'PENDING',
        { status: 'FAILED' },
      );
    });
  });

  describe('verify', () => {
    const verifying = {
      id: 'payment-123',
      orderId: 'order-123',
      amount: 50000,
      status: 'VERIFYING',
    };

    it('should move VERIFYING to PAID with one conditional update', async () => {
      const tx = prismaMock.client;
      tx.orm.public.Payment.first
        .mockResolvedValueOnce(verifying)
        .mockResolvedValueOnce({ ...verifying, status: 'PAID' });
      vi.mocked(transitionPayment).mockResolvedValue(true);

      const result = await service.verify('order-123', tx);

      expect(result.status).toBe('PAID');
      expect(transitionPayment).toHaveBeenCalledWith(
        tx,
        'payment-123',
        'VERIFYING',
        expect.objectContaining({
          status: 'PAID',
          paidAt: expect.any(String),
          verifiedAt: expect.any(String),
        }),
      );

      // Batas modul: Payment tidak boleh membaca atau mengubah tabel order.
      expect(prismaMock.client.orm.public.FeedCareOrder).toBeUndefined();
    });

    it('should fail when another request already changed it (0 rows updated)', async () => {
      const tx = prismaMock.client;
      tx.orm.public.Payment.first.mockResolvedValue(verifying);
      // Dua admin menekan verify bersamaan: database mengubah 0 baris untuk yang kalah.
      vi.mocked(transitionPayment).mockResolvedValue(false);

      await expect(service.verify('order-123', tx)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should reject verification when payment is not VERIFYING', async () => {
      const tx = prismaMock.client;
      tx.orm.public.Payment.first.mockResolvedValue({
        ...verifying,
        status: 'PENDING',
      });

      await expect(service.verify('order-123', tx)).rejects.toThrow(
        BadRequestException,
      );
      expect(transitionPayment).not.toHaveBeenCalled();
    });
  });

  describe('reject', () => {
    const verifying = {
      id: 'payment-123',
      orderId: 'order-123',
      status: 'VERIFYING',
    };

    it('should reject payment, save the reason, and audit in one transaction', async () => {
      prismaMock.client.orm.public.Payment.first
        .mockResolvedValueOnce(verifying)
        .mockResolvedValueOnce({
          ...verifying,
          status: 'REJECTED',
          rejectionReason: 'Bukti pembayaran tidak jelas',
        });
      vi.mocked(transitionPayment).mockResolvedValue(true);

      const result = await service.reject(
        'order-123',
        'Bukti pembayaran tidak jelas',
      );

      expect(result.status).toBe('REJECTED');
      expect(transitionPayment).toHaveBeenCalledWith(
        prismaMock.client,
        'payment-123',
        'VERIFYING',
        { status: 'REJECTED', rejectionReason: 'Bukti pembayaran tidak jelas' },
      );

      expect(prismaMock.client.transaction).toHaveBeenCalledTimes(1);
      expect(auditMock.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'FEEDCARE_PAYMENT_REJECTED',
          entity: 'Payment',
          entityId: 'payment-123',
        }),
        prismaMock.client,
      );
    });

    it('should not audit when the payment was already changed (0 rows)', async () => {
      prismaMock.client.orm.public.Payment.first.mockResolvedValue(verifying);
      vi.mocked(transitionPayment).mockResolvedValue(false);

      await expect(
        service.reject('order-123', 'Bukti tidak valid'),
      ).rejects.toThrow(BadRequestException);

      expect(auditMock.log).not.toHaveBeenCalled();
    });

    it('should reject payment rejection when status is not VERIFYING', async () => {
      prismaMock.client.orm.public.Payment.first.mockResolvedValue({
        ...verifying,
        status: 'PAID',
      });

      await expect(
        service.reject('order-123', 'Bukti tidak valid'),
      ).rejects.toThrow(BadRequestException);

      expect(transitionPayment).not.toHaveBeenCalled();
      expect(auditMock.log).not.toHaveBeenCalled();
    });
  });
});
