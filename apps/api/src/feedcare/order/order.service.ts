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
const MAX_ORDER_LINES = 100;
const MAX_ITEM_QUANTITY = 2_147_483_647;

function toMinorUnits(value: number | string) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(value));
  if (!match) {
    throw new BadRequestException('Harga produk tidak valid.');
  }
  return BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0'));
}

function fromMinorUnits(value: bigint) {
  const whole = value / 100n;
  const fraction = String(value % 100n).padStart(2, '0');
  return fraction === '00' ? String(whole) : `${whole}.${fraction}`;
}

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

          const orderItems = await tx.orm.public.FeedCareOrderItem.where({
            orderId: order.id,
          }).all();
          const stockLines = orderItems.length
            ? orderItems
            : order.itemId
              ? [{ itemId: order.itemId, quantity: order.quantity }]
              : [];
          for (const line of stockLines) {
            if (!line.itemId) continue;
            await this.itemService.releaseFeedCareStock(
              line.itemId,
              line.quantity,
              tx,
            );
          }
          const stockRestored = stockLines.some((line) => Boolean(line.itemId));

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
    const requestedItems =
      data.items ??
      (typeof data.itemId === 'string' && data.itemId.trim()
        ? [{ itemId: data.itemId, quantity: 1 }]
        : []);
    if (
      !Array.isArray(requestedItems) ||
      requestedItems.length < 1 ||
      requestedItems.length > MAX_ORDER_LINES
    ) {
      throw new BadRequestException(
        `Pesanan harus berisi 1 sampai ${MAX_ORDER_LINES} produk FeedCare.`,
      );
    }

    const quantityByItem = new Map<string, number>();
    for (const line of requestedItems) {
      if (
        !line ||
        typeof line.itemId !== 'string' ||
        !line.itemId.trim() ||
        !Number.isSafeInteger(line.quantity) ||
        line.quantity < 1 ||
        line.quantity > MAX_ITEM_QUANTITY
      ) {
        throw new BadRequestException(
          'Produk dan jumlah item pada pesanan tidak valid.',
        );
      }
      const itemId = line.itemId.trim();
      const quantity = (quantityByItem.get(itemId) ?? 0) + line.quantity;
      if (!Number.isSafeInteger(quantity) || quantity > MAX_ITEM_QUANTITY) {
        throw new BadRequestException('Jumlah produk melebihi batas maksimum.');
      }
      quantityByItem.set(itemId, quantity);
    }
    const lines = [...quantityByItem].map(([itemId, quantity]) => ({
      itemId,
      quantity,
    }));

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
          const reservedLines = [];
          let totalAmountMinor = 0n;
          let totalQuantity = 0;
          for (const line of lines) {
            const item = await this.itemService.reserveFeedCareStock(
              line.itemId,
              tx,
              line.quantity,
            );
            const unitPriceMinor = toMinorUnits(item.price);
            if (unitPriceMinor <= 0n) {
              throw new BadRequestException('Harga produk harus lebih dari nol.');
            }
            totalAmountMinor += unitPriceMinor * BigInt(line.quantity);
            totalQuantity += line.quantity;
            if (totalQuantity > MAX_ITEM_QUANTITY) {
              throw new BadRequestException(
                'Total jumlah produk melebihi batas maksimum.',
              );
            }
            reservedLines.push({ ...line, item, unitPrice: String(item.price) });
          }
          const totalAmount = fromMinorUnits(totalAmountMinor);
          const order = await tx.orm.public.FeedCareOrder.create({
            orderNumber: this.generateOrderNumber(),
            donorId: donor.id,
            packageId: null,
            itemId: reservedLines.length === 1 ? reservedLines[0].item.id : null,
            quantity: totalQuantity,
            mealsPurchased: null,
            totalAmount,
            status: 'PENDING',
          });

          for (const line of reservedLines) {
            await tx.orm.public.FeedCareOrderItem.create({
              orderId: order.id,
              itemId: line.item.id,
              itemName: line.item.name,
              quantity: line.quantity,
              unitPrice: line.unitPrice,
            });
          }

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
          const [payment, item, feedCarePackage, orderItems] = await Promise.all([
            this.paymentService.findForOrder(order.id),
            order.itemId ? this.itemService.findOne(order.itemId) : null,
            order.packageId
              ? this.prisma.client.orm.public.FeedCarePackage.first({
                  id: order.packageId,
                })
              : null,
            this.prisma.client.orm.public.FeedCareOrderItem.where({
              orderId: order.id,
            }).all(),
          ]);

          return {
            id: order.id,
            orderNumber: order.orderNumber,
            itemName: orderItems.length
              ? orderItems.map((line) => line.itemName).join(', ')
              : item?.name ?? feedCarePackage?.name ?? 'Kontribusi FeedCare',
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
    return Promise.all(
      orders.map(async (order) => {
        const orderItems = await this.prisma.client.orm.public.FeedCareOrderItem.where({
          orderId: order.id,
        }).all();
        if (!order.itemId && orderItems.length === 0) return null;
        const donor = await this.donorService.findById(order.donorId);
        const legacyItem = order.itemId
          ? await this.itemService.findOne(order.itemId)
          : null;
        const itemName = orderItems.length
          ? orderItems.map((line) => line.itemName).join(', ')
          : legacyItem?.name;
        return itemName ? { order, donor, item: { name: itemName } } : null;
      }),
    ).then((entries) => entries.filter((entry) => entry !== null));
  }

  async findPaidProductOrder(
    orderId: string,
    db: DbContext = this.prisma.client,
  ) {
    const order = await this.findById(orderId, db);
    const orderItems = await db.orm.public.FeedCareOrderItem.where({
      orderId: order.id,
    }).all();
    if (order.status !== 'PAID' || (!order.itemId && orderItems.length === 0)) {
      throw new ConflictException(
        'Penyaluran hanya dapat dibuat untuk pesanan produk yang sudah dibayar.',
      );
    }

    const [donor, legacyItem] = await Promise.all([
      this.donorService.findById(order.donorId),
      order.itemId ? this.itemService.findOne(order.itemId) : null,
    ]);

    const itemName = orderItems.length
      ? orderItems.map((line) => line.itemName).join(', ')
      : legacyItem?.name;
    return { order, donor, item: { name: itemName ?? 'Produk FeedCare' } };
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
