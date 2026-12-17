import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { AuditLogService } from '../../common/logging/audit-log.service.js';
import type { DbContext, TxContext } from '../../prisma/db-context.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PAYMENT_EXPIRY_MS } from './payment-policy.js';
import { transitionPayment } from './payment-state.js';

@Injectable()
export class PaymentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
  ) {}

  // Nominal tagihan diberikan oleh pemanggil (modul Order). Payment tidak
  // membaca tabel order. `db` opsional agar bisa ikut transaksi pemanggil.
  async createForOrder(
    orderId: string,
    amount: number | string,
    db: DbContext = this.prisma.client,
    method = 'QRIS',
  ) {
    const existingPayment = await db.orm.public.Payment.first({
      orderId,
    });

    if (existingPayment) {
      return existingPayment;
    }

    return db.orm.public.Payment.create({
      orderId,
      amount: String(amount),
      method,
      status: 'PENDING',
    });
  }

  async findByOrder(orderId: string, db: DbContext = this.prisma.client) {
    const payment = await this.findForOrder(orderId, db);

    if (!payment) {
      throw new NotFoundException(
        'Payment untuk order tersebut tidak ditemukan.',
      );
    }

    return payment;
  }

  async findForOrder(orderId: string, db: DbContext = this.prisma.client) {
    return db.orm.public.Payment.first({ orderId });
  }

  async findVerificationQueue() {
    const payments = await this.prisma.client.orm.public.Payment.all();

    return payments
      .filter((payment) => payment.status === 'VERIFYING')
      .sort(
        (left, right) =>
          Date.parse(right.updatedAt) - Date.parse(left.updatedAt),
      );
  }

  async findExpiredBefore(cutoff: Date) {
    const payments = await this.prisma.client.orm.public.Payment.all();

    return payments
      .filter((payment) => {
        if (!['PENDING', 'REJECTED'].includes(payment.status)) {
          return false;
        }

        const deadlineBase =
          payment.status === 'REJECTED' ? payment.updatedAt : payment.createdAt;
        const deadlineBaseMs = Date.parse(deadlineBase);

        return (
          Number.isFinite(deadlineBaseMs) && deadlineBaseMs <= cutoff.getTime()
        );
      })
      .map((payment) => ({
        id: payment.id,
        orderId: payment.orderId,
        status: payment.status,
      }));
  }

  async submitProof(
    orderId: string,
    proofUrl: string,
    submittedAmount?: number,
  ) {
    return this.prisma.client.transaction(async (tx) => {
      const payment = await this.findByOrder(orderId, tx);

      if (!['PENDING', 'REJECTED'].includes(payment.status)) {
        throw new BadRequestException(
          'Bukti pembayaran hanya dapat dikirim saat status PENDING atau REJECTED.',
        );
      }

      const deadlineBase =
        payment.status === 'REJECTED' ? payment.updatedAt : payment.createdAt;
      const deadlineBaseMs = Date.parse(deadlineBase);
      if (
        !Number.isFinite(deadlineBaseMs) ||
        Date.now() >= deadlineBaseMs + PAYMENT_EXPIRY_MS
      ) {
        throw new BadRequestException(
          'Waktu pembayaran habis. Buat pesanan baru untuk melanjutkan.',
        );
      }

      const expectedAmount = Number(payment.amount);
      if (!Number.isFinite(expectedAmount) || expectedAmount <= 0) {
        throw new BadRequestException(
          'Nominal pembayaran yang ditetapkan sistem tidak valid.',
        );
      }

      if (
        submittedAmount !== undefined &&
        (!Number.isFinite(submittedAmount) ||
          submittedAmount !== expectedAmount)
      ) {
        throw new BadRequestException(
          'Nominal pembayaran harus sesuai dengan tagihan dari sistem.',
        );
      }

      if (!proofUrl || !proofUrl.trim()) {
        throw new BadRequestException('Bukti pembayaran wajib diupload.');
      }

      const changed = await transitionPayment(tx, payment.id, payment.status, {
        paidAmount: String(payment.amount),
        proofUrl: proofUrl.trim(),
        rejectionReason: null,
        status: 'VERIFYING',
      });

      if (!changed) {
        throw new BadRequestException(
          'Pembayaran sudah kedaluwarsa atau berubah. Buat pesanan baru.',
        );
      }

      return this.findByOrder(orderId, tx);
    });
  }

  async expireIfDue(orderId: string, cutoff: Date, tx: TxContext) {
    const payment = await this.findByOrder(orderId, tx);

    if (!['PENDING', 'REJECTED'].includes(payment.status)) {
      return null;
    }

    const deadlineBase =
      payment.status === 'REJECTED' ? payment.updatedAt : payment.createdAt;
    const deadlineBaseMs = Date.parse(deadlineBase);
    if (!Number.isFinite(deadlineBaseMs) || deadlineBaseMs > cutoff.getTime()) {
      return null;
    }

    const changed = await transitionPayment(tx, payment.id, payment.status, {
      status: 'FAILED',
    });

    return changed ? { ...payment, status: 'FAILED' } : null;
  }

  // Hanya mengubah payment. Mengubah status order dan mencatat audit log adalah
  // tugas modul Order (OrderService.verifyPayment), dalam satu transaksi.
  // Wajib dipanggil dengan `tx` agar perubahan status bersifat atomik.
  async verify(orderId: string, tx: TxContext) {
    const payment = await this.findByOrder(orderId, tx);

    if (payment.status !== 'VERIFYING') {
      throw new BadRequestException(
        'Payment belum berada pada status VERIFYING.',
      );
    }

    const now = new Date().toISOString();

    // Jika dua admin menekan verify bersamaan, hanya satu yang berhasil
    // mengubah baris; yang lain mendapat `false` dan ditolak.
    const changed = await transitionPayment(tx, payment.id, 'VERIFYING', {
      status: 'PAID',
      paidAt: now,
      verifiedAt: now,
    });

    if (!changed) {
      throw new BadRequestException(
        'Payment belum berada pada status VERIFYING.',
      );
    }

    return this.findByOrder(orderId, tx);
  }

  async reject(orderId: string, rejectionReason: string) {
    return this.prisma.client.transaction(async (tx) => {
      const payment = await this.findByOrder(orderId, tx);

      if (payment.status !== 'VERIFYING') {
        throw new BadRequestException(
          'Payment belum berada pada status VERIFYING.',
        );
      }

      const changed = await transitionPayment(tx, payment.id, 'VERIFYING', {
        status: 'REJECTED',
        rejectionReason,
      });

      if (!changed) {
        throw new BadRequestException(
          'Payment belum berada pada status VERIFYING.',
        );
      }

      await this.auditLog.log(
        {
          action: 'FEEDCARE_PAYMENT_REJECTED',
          entity: 'Payment',
          entityId: payment.id,
          oldValue: { status: 'VERIFYING' },
          newValue: { status: 'REJECTED', rejectionReason, orderId },
        },
        tx,
      );

      return this.findByOrder(orderId, tx);
    });
  }
}
