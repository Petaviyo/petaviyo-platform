import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';

import { AppLoggerService } from '../../common/logging/app-logger.service.js';
import { AuditLogService } from '../../common/logging/audit-log.service.js';
import type { DbContext } from '../../prisma/db-context.js';
import { isUniqueViolation } from '../../prisma/db-errors.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ItemService } from '../../catalog/item/item.service.js';
import { DonorService } from '../donor/donor.service.js';
import { PaymentService } from '../payment/payment.service.js';
import { PAYMENT_EXPIRY_MS } from '../payment/payment-policy.js';

import { CreateOrderDto } from './dto/create-order.dto.js';

const MAX_ORDER_NUMBER_ATTEMPTS = 5;
const PAYMENT_EXPIRY_SWEEP_INTERVAL_MS = 30 * 1000;

@Injectable()
export class OrderService implements OnModuleInit, OnModuleDestroy {
  private expiryInterval?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly appLogger: AppLoggerService,
    private readonly auditLog: AuditLogService,
    private readonly donorService: DonorService,
    private readonly paymentService: PaymentService,
    private readonly itemService: ItemService,
  ) {}

  onModuleInit() {
    this.runPaymentExpirySweep();
    this.expiryInterval = setInterval(
      () => this.runPaymentExpirySweep(),
      PAYMENT_EXPIRY_SWEEP_INTERVAL_MS,
    );
    this.expiryInterval.unref();
  }

  onModuleDestroy() {
    if (this.expiryInterval) {
      clearInterval(this.expiryInterval);
    }
  }

  async expireUnpaidOrders(now = new Date()) {
    const cutoff = new Date(now.getTime() - PAYMENT_EXPIRY_MS);
    const expiredPayments = await this.paymentService.findExpiredBefore(cutoff);

    for (const expiredPayment of expiredPayments) {
      try {
        const didExpire = await this.prisma.client.transaction(async (tx) => {
          const payment = await this.paymentService.expireIfDue(
            expiredPayment.orderId,
            cutoff,
            tx,
          );
          if (!payment) {
            return false;
          }

          const order = await this.findById(expiredPayment.orderId, tx);
          if (order.status !== 'PENDING') {
            throw new ConflictException(
              'Status pesanan berubah sebelum payment kedaluwarsa.',
            );
          }

          const stockRestored = Boolean(order.itemId);
          if (order.itemId) {
            await this.itemService.releaseFeedCareStock(
              order.itemId,
              order.quantity,
              tx,
            );
          }

          const updatedOrder = await tx.orm.public.FeedCareOrder.where({
            id: order.id,
          }).update({ status: 'FAILED' });
          if (!updatedOrder) {
            throw new NotFoundException(
              'Pesanan tidak ditemukan saat mengakhiri payment kedaluwarsa.',
            );
          }

          await this.auditLog.log(
            {
              action: 'FEEDCARE_PAYMENT_EXPIRED',
              entity: 'Payment',
              entityId: payment.id,
              oldValue: { status: expiredPayment.status },
              newValue: {
                status: 'FAILED',
                orderId: order.id,
                stockRestored,
              },
            },
            tx,
          );

          return true;
        });

        if (didExpire) {
          this.appLogger.info('OrderService', 'FEEDCARE_PAYMENT_EXPIRED', {
            orderId: expiredPayment.orderId,
          });
        }
      } catch (error) {
        this.appLogger.error(
          'OrderService',
          'FEEDCARE_PAYMENT_EXPIRY_FAILED',
          error,
          { orderId: expiredPayment.orderId },
        );
      }
    }
  }

  async create(data: CreateOrderDto) {
    if (typeof data.itemId !== 'string' || !data.itemId.trim()) {
      throw new BadRequestException('Item FeedCare wajib dipilih.');
    }

    const requestedMethod = data.paymentMethod ?? 'QRIS';
    let paymentMethod = 'QRIS';
    if (requestedMethod === 'BANK_TRANSFER') {
      const bank =
        typeof data.bank === 'string' ? data.bank.trim().toUpperCase() : '';
      if (!bank || !['BCA', 'BRI', 'BNI', 'MANDIRI'].includes(bank)) {
        throw new BadRequestException(
          'Pilih bank yang tersedia untuk transfer bank.',
        );
      }
      paymentMethod = `BANK_TRANSFER:${bank}`;
    } else if (
      requestedMethod !== 'QRIS' ||
      (data.bank !== undefined && data.bank !== '')
    ) {
      throw new BadRequestException('Metode pembayaran tidak valid.');
    }

    const donor = await this.donorService.findByPhone(data.phone);

    if (!donor) {
      throw new NotFoundException(
        'Donor tidak ditemukan. Buat donor terlebih dahulu.',
      );
    }

    for (let attempt = 1; ; attempt++) {
      try {
        // Order dan payment dibuat dalam SATU transaksi: tidak akan pernah ada
        // order tanpa payment (atau sebaliknya) jika salah satu langkah gagal.
        return await this.prisma.client.transaction(async (tx) => {
          const item = await this.itemService.reserveFeedCareStock(
            data.itemId,
            tx,
          );
          const totalAmount = String(item.price);
          const order = await tx.orm.public.FeedCareOrder.create({
            orderNumber: this.generateOrderNumber(),
            donorId: donor.id,
            packageId: null,
            itemId: item.id,
            quantity: 1,
            mealsPurchased: null,
            totalAmount,
            status: 'PENDING',
          });

          await this.paymentService.createForOrder(
            order.id,
            order.totalAmount,
            tx,
            paymentMethod,
          );

          return order;
        });
      } catch (error) {
        // Nomor order acak bisa bentrok (sangat jarang). Database menolaknya
        // lewat unique constraint, lalu kita coba lagi dengan nomor baru.
        const collided = isUniqueViolation(error, 'orderNumber');

        if (!collided || attempt >= MAX_ORDER_NUMBER_ATTEMPTS) {
          throw error;
        }
      }
    }
  }

  async findForDonor(donorId: string) {
    if (!donorId.trim()) {
      throw new BadRequestException('ID akun member wajib diisi.');
    }

    const orders = await this.prisma.client.orm.public.FeedCareOrder.where({
      donorId,
    }).all();

    return Promise.all(
      orders
        .slice()
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
        .map(async (order) => {
          const [payment, item, feedCarePackage] = await Promise.all([
            this.paymentService.findForOrder(order.id),
            order.itemId ? this.itemService.findOne(order.itemId) : null,
            order.packageId
              ? this.prisma.client.orm.public.FeedCarePackage.first({
                  id: order.packageId,
                })
              : null,
          ]);

          return {
            id: order.id,
            orderNumber: order.orderNumber,
            itemName: item?.name ?? feedCarePackage?.name ?? 'Kontribusi FeedCare',
            quantity: order.quantity,
            totalAmount: String(order.totalAmount),
            status: order.status,
            createdAt: order.createdAt,
            paymentStatus: payment?.status ?? null,
            paymentVerifiedAt: payment?.verifiedAt ?? null,
            paymentRejectionReason: payment?.rejectionReason ?? null,
            distribution: null,
          };
        }),
    );
  }

  async findOrderIdsForDonor(donorId: string) {
    if (!donorId.trim()) {
      throw new BadRequestException('ID akun member wajib diisi.');
    }

    const orders = await this.prisma.client.orm.public.FeedCareOrder.where({
      donorId,
    }).all();
    return orders.map((order) => order.id);
  }

  async findById(orderId: string, db: DbContext = this.prisma.client) {
    const order = await db.orm.public.FeedCareOrder.first({
      id: orderId,
    });

    if (!order) {
      throw new NotFoundException('FeedCare Order tidak ditemukan.');
    }

    return order;
  }

  async findPaidProductOrders() {
    const orders = await this.prisma.client.orm.public.FeedCareOrder.where({
      status: 'PAID',
    }).all();
    const productOrders = orders.filter(
      (order): order is typeof order & { itemId: string } =>
        typeof order.itemId === 'string',
    );

    return Promise.all(
      productOrders.map(async (order) => {
        const donor = await this.donorService.findById(order.donorId);
        const item = await this.itemService.findOne(order.itemId);
        return { order, donor, item };
      }),
    );
  }

  async findPaidProductOrder(
    orderId: string,
    db: DbContext = this.prisma.client,
  ) {
    const order = await this.findById(orderId, db);
    if (order.status !== 'PAID' || !order.itemId) {
      throw new ConflictException(
        'Penyaluran hanya dapat dibuat untuk pesanan produk yang sudah dibayar.',
      );
    }

    const [donor, item] = await Promise.all([
      this.donorService.findById(order.donorId),
      this.itemService.findOne(order.itemId),
    ]);

    return { order, donor, item };
  }

  // Membuat payment untuk order yang sudah ada (idempotent).
  async ensurePayment(orderId: string) {
    const order = await this.findById(orderId);

    return this.paymentService.createForOrder(order.id, order.totalAmount);
  }

  async findPaymentsForVerification() {
    const payments = await this.paymentService.findVerificationQueue();

    return Promise.all(
      payments.map(async (payment) => {
        const order = await this.findById(payment.orderId);
        const donor = await this.donorService.findById(order.donorId);

        return {
          id: payment.id,
          orderId: order.id,
          orderNumber: order.orderNumber,
          totalAmount: order.totalAmount,
          quantity: order.quantity,
          itemId: order.itemId,
          buyer: {
            name: donor.name,
            email: donor.email,
            phone: donor.phone,
          },
          method: payment.method,
          paymentAmount: payment.amount,
          paidAmount: payment.paidAmount,
          proofUrl: payment.proofUrl,
          submittedAt: payment.updatedAt,
        };
      }),
    );
  }

  // Verifikasi pembayaran. Tiga langkah berikut berhasil atau gagal BERSAMA
  // (satu transaksi): payment menjadi PAID, order menjadi PAID, audit log dicatat.
  async verifyPayment(orderId: string) {
    return this.prisma.client.transaction(async (tx) => {
      await this.findById(orderId, tx);

      const payment = await this.paymentService.verify(orderId, tx);

      await tx.orm.public.FeedCareOrder.where({ id: orderId }).update({
        status: 'PAID',
      });

      await this.auditLog.log(
        {
          action: 'FEEDCARE_PAYMENT_VERIFIED',
          entity: 'Payment',
          entityId: payment.id,
          oldValue: { status: 'VERIFYING' },
          newValue: { status: 'PAID', orderId },
        },
        tx,
      );

      return payment;
    });
  }

  // FC-YYYYMMDD-XXXXXX. Bagian acak memakai crypto (bukan Math.random) agar
  // tidak mudah ditebak: 6 karakter heksadesimal = 16,7 juta kemungkinan/hari.
  private generateOrderNumber() {
    const now = new Date();

    const datePart = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('');

    const randomPart = randomBytes(3).toString('hex').toUpperCase();

    return `FC-${datePart}-${randomPart}`;
  }

  private runPaymentExpirySweep() {
    void this.expireUnpaidOrders().catch((error: unknown) => {
      this.appLogger.error(
        'OrderService',
        'FEEDCARE_PAYMENT_EXPIRY_SWEEP_FAILED',
        error,
      );
    });
  }
}
