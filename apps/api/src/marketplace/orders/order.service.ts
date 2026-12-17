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
import { DonorService } from '../../feedcare/donor/donor.service.js';
import { PAYMENT_EXPIRY_MS } from '../../feedcare/payment/payment-policy.js';
import type { DbContext, TxContext } from '../../prisma/db-context.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { isUniqueViolation } from '../../prisma/db-errors.js';
import { ItemService } from '../../catalog/item/item.service.js';
import { CartService } from '../cart/cart.service.js';
import {
  MARKETPLACE_PAYMENT_OPTIONS,
  MARKETPLACE_SHIPPING_OPTIONS,
} from '../shipping-options.js';

const MAX_QUANTITY = 2_147_483_647;
const PAYMENT_EXPIRY_SWEEP_INTERVAL_MS = 30 * 1000;

function toMinorUnits(value: string | number) {
  const [whole, fraction = ''] = String(value).split('.');
  return BigInt(whole) * 100n + BigInt((fraction + '00').slice(0, 2));
}

function fromMinorUnits(value: bigint) {
  return `${value / 100n}.${String(value % 100n).padStart(2, '0')}`;
}

type CheckoutData = {
  recipientName?: unknown;
  phone?: unknown;
  address?: unknown;
  city?: unknown;
  province?: unknown;
  postalCode?: unknown;
  district?: unknown;
  addressDetails?: unknown;
  latitude?: unknown;
  longitude?: unknown;
  courierCode?: unknown;
  cartItemIds?: unknown;
  items?: unknown;
};

type CheckoutLine = {
  itemId: string;
  quantity: number;
  variantId?: string;
};

@Injectable()
export class MarketplaceOrderService implements OnModuleInit, OnModuleDestroy {
  private expiryInterval?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly donorService: DonorService,
    private readonly itemService: ItemService,
    private readonly cartService: CartService,
    private readonly appLogger: AppLoggerService,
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
    if (this.expiryInterval) clearInterval(this.expiryInterval);
  }

  getShippingOptions() {
    return MARKETPLACE_SHIPPING_OPTIONS.map((option) => ({
      ...option,
      isDummy: true,
    }));
  }

  getPaymentOptions() {
    return MARKETPLACE_PAYMENT_OPTIONS;
  }

  async checkout(donorId: string, data: CheckoutData) {
    await this.expireUnpaidOrders();
    const address = this.validateAddress(data);
    const courier = MARKETPLACE_SHIPPING_OPTIONS.find(
      (option) => option.code === data.courierCode,
    );
    if (!courier) {
      throw new BadRequestException('Pilihan kurir tidak valid.');
    }

    const cartItemIds = this.validateCartItemIds(data.cartItemIds);
    const lines = this.validateDirectItems(data.items);
    if (Boolean(cartItemIds) === Boolean(lines)) {
      throw new BadRequestException(
        'Checkout harus berisi item keranjang terpilih atau daftar item langsung.',
      );
    }

    const donor = await this.donorService.findById(donorId);
    const selectedCartItems = cartItemIds
      ? await this.cartService.findSelectedItems(donor.id, cartItemIds)
      : [];
    const checkoutLines =
      lines ??
      selectedCartItems.map((cartItem) => ({
        itemId: cartItem.itemId,
        quantity: cartItem.quantity,
        ...(cartItem.variantId ? { variantId: cartItem.variantId } : {}),
      }));

    const products = await Promise.all(
      checkoutLines.map(({ itemId, variantId }) =>
        this.itemService.findPurchasableProduct(itemId, variantId),
      ),
    );
    const shippingFee = toMinorUnits(courier.fee);
    const orderNumber = this.generateOrderNumber();

    try {
      return await this.prisma.client.transaction(async (tx) => {
        await this.assertCartUnchanged(
          donor.id,
          cartItemIds,
          selectedCartItems,
          tx,
        );
        const reservedProducts: Array<{
          product: (typeof products)[number];
          quantity: number;
          price: string;
          variantId: string | null;
          variantName: string | null;
        }> = [];
        for (const [index, product] of products.entries()) {
          const line = checkoutLines[index];
          const plan = line.variantId
            ? this.prisma.client.raw.sql`
                UPDATE "itemVariant"
                SET "stock" = "stock" - ${line.quantity}
                WHERE "id" = ${line.variantId}
                  AND "itemId" = ${product.id}
                  AND "stock" >= ${line.quantity}
                  AND "isActive" = TRUE
                  AND EXISTS (
                    SELECT 1 FROM "item"
                    WHERE "id" = ${product.id}
                      AND "isActive" = TRUE
                      AND "itemType" = 'PRODUCT'
                  )
                RETURNING "price", "name"
              `
                .returnsRow({
                  price: 'pg/numeric@1',
                  name: 'pg/text@1',
                })
                .build()
            : this.prisma.client.raw.sql`
                UPDATE "item"
                SET "stock" = "stock" - ${line.quantity}
                WHERE "id" = ${product.id}
                  AND "stock" >= ${line.quantity}
                  AND "isActive" = TRUE
                  AND "itemType" = 'PRODUCT'
                  AND NOT EXISTS (
                    SELECT 1 FROM "itemVariant"
                    WHERE "itemId" = ${product.id} AND "isActive" = TRUE
                  )
                RETURNING "price", NULL::text AS "name"
              `
                .returnsRow({
                  price: 'pg/numeric@1',
                  name: 'pg/text@1',
                })
                .build();
          const [reserved] = await tx.query(plan);
          if (!reserved) {
            throw new ConflictException(
              `Stok ${product.name} berubah. Periksa keranjang dan coba lagi.`,
            );
          }
          reservedProducts.push({
            product,
            quantity: line.quantity,
            price: String(reserved.price),
            variantId: line.variantId ?? null,
            variantName: reserved.name,
          });
        }

        const subtotal = reservedProducts.reduce(
          (sum, line) => sum + toMinorUnits(line.price) * BigInt(line.quantity),
          0n,
        );
        const order = await tx.orm.public.MarketplaceOrder.create({
          orderNumber,
          donorId: donor.id,
          ...address,
          courierCode: courier.code,
          courierName: courier.name,
          shippingFee: fromMinorUnits(shippingFee),
          subtotal: fromMinorUnits(subtotal),
          totalAmount: fromMinorUnits(subtotal + shippingFee),
          status: 'PENDING_PAYMENT',
        });

        for (const line of reservedProducts) {
          await tx.orm.public.MarketplaceOrderItem.create({
            orderId: order.id,
            itemId: line.product.id,
            variantId: line.variantId,
            variantName: line.variantName,
            itemName: line.product.name,
            itemCode: line.product.itemCode,
            unitPrice: line.price,
            quantity: line.quantity,
            ownerType: line.product.ownerType,
            ownerId: line.product.ownerId,
          });
        }

        await tx.orm.public.MarketplacePayment.create({
          orderId: order.id,
          amount: order.totalAmount,
          method: 'UNSELECTED',
          status: 'PENDING',
        });

        if (cartItemIds) {
          await this.cartService.removeSelectedItems(donor.id, cartItemIds, tx);
        }

        return this.findOrder(order.id, tx);
      });
    } catch (error) {
      if (isUniqueViolation(error, 'orderNumber')) {
        throw new ConflictException(
          'Nomor pesanan bentrok. Silakan coba checkout kembali.',
        );
      }
      throw error;
    }
  }

  async findMine(donorId: string) {
    await this.expireUnpaidOrders();
    const orders = await this.prisma.client.orm.public.MarketplaceOrder.where({
      donorId,
    }).all();
    return Promise.all(
      orders
        .sort(
          (left, right) =>
            Date.parse(right.createdAt) - Date.parse(left.createdAt),
        )
        .map((order) => this.findOrder(order.id)),
    );
  }

  async getPayment(donorId: string, orderId: string) {
    await this.expireUnpaidOrders();
    const order = await this.findOrderForDonor(donorId, orderId);
    const payment =
      await this.prisma.client.orm.public.MarketplacePayment.first({
        orderId: order.id,
      });
    if (!payment) {
      throw new NotFoundException('Data pembayaran pesanan tidak ditemukan.');
    }
    return {
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        totalAmount: String(order.totalAmount),
        status: order.status,
      },
      payment,
      options: this.getPaymentOptions(),
      instructions:
        payment.method === 'UNSELECTED'
          ? 'Pilih metode pembayaran untuk melihat instruksi pembayaran.'
          : 'Instruksi pembayaran masih dummy. Bukti pembayaran dapat dikirim setelah melakukan pembayaran.',
    };
  }

  async selectPayment(donorId: string, orderId: string, method: unknown) {
    await this.expireUnpaidOrders();
    const order = await this.findOrderForDonor(donorId, orderId);
    if (
      typeof method !== 'string' ||
      !MARKETPLACE_PAYMENT_OPTIONS.some((option) => option.code === method)
    ) {
      throw new BadRequestException('Metode pembayaran tidak tersedia.');
    }
    const payment =
      await this.prisma.client.orm.public.MarketplacePayment.first({ orderId });
    if (
      order.status !== 'PENDING_PAYMENT' ||
      !payment ||
      !['PENDING', 'REJECTED'].includes(payment.status)
    ) {
      throw new ConflictException(
        'Metode pembayaran hanya dapat diubah saat menunggu pembayaran.',
      );
    }
    const updated =
      await this.prisma.client.orm.public.MarketplacePayment.where({
        orderId,
      }).update({ method, status: 'PENDING', rejectionReason: null });
    if (!updated) {
      throw new NotFoundException('Data pembayaran pesanan tidak ditemukan.');
    }
    return this.getPayment(donorId, orderId);
  }

  async submitPaymentProof(
    donorId: string,
    orderId: string,
    proofUrl: unknown,
  ) {
    await this.expireUnpaidOrders();
    const order = await this.findOrderForDonor(donorId, orderId);
    if (order.status !== 'PENDING_PAYMENT') {
      throw new ConflictException(
        'Pembayaran hanya dapat dikirim untuk pesanan yang menunggu pembayaran.',
      );
    }
    if (typeof proofUrl !== 'string' || !proofUrl.trim()) {
      throw new BadRequestException('URL bukti pembayaran wajib diisi.');
    }
    const payment =
      await this.prisma.client.orm.public.MarketplacePayment.first({
        orderId,
      });
    if (!payment) {
      throw new NotFoundException('Data pembayaran pesanan tidak ditemukan.');
    }
    if (payment.method === 'UNSELECTED') {
      throw new BadRequestException('Pilih metode pembayaran terlebih dahulu.');
    }
    if (!['PENDING', 'REJECTED'].includes(payment.status)) {
      throw new ConflictException(
        'Bukti pembayaran tidak dapat dikirim pada status saat ini.',
      );
    }
    await this.prisma.client.orm.public.MarketplacePayment.where({
      orderId,
    }).update({
      proofUrl: proofUrl.trim(),
      status: 'VERIFYING',
      rejectionReason: null,
    });
    return this.getPayment(donorId, orderId);
  }

  async cancel(donorId: string, orderId: string) {
    return this.prisma.client.transaction(async (tx) => {
      const order = await this.findOrderForDonor(donorId, orderId, tx);
      const payment = await tx.orm.public.MarketplacePayment.first({
        orderId: order.id,
      });
      if (
        order.status !== 'PENDING_PAYMENT' ||
        (payment && !['PENDING', 'REJECTED'].includes(payment.status))
      ) {
        throw new ConflictException(
          'Pesanan hanya dapat dibatalkan sebelum pembayaran diverifikasi.',
        );
      }
      const cancelPlan = this.prisma.client.raw.sql`
        UPDATE "marketplaceOrder"
        SET "status" = 'CANCELLED'
        WHERE "id" = ${order.id}
          AND "status" = 'PENDING_PAYMENT'
        RETURNING "id"
      `
        .returnsRow({ id: 'pg/text@1' })
        .build();
      const [cancelled] = await tx.query(cancelPlan);
      if (!cancelled) {
        throw new ConflictException(
          'Pesanan sudah berubah dan tidak dapat dibatalkan.',
        );
      }
      await this.restoreOrderStock(order.id, tx);
      if (payment) {
        await tx.orm.public.MarketplacePayment.where({
          orderId: order.id,
        }).update({ status: 'FAILED' });
      }
      return this.findOrder(order.id, tx);
    });
  }

  async findVerificationQueue() {
    const payments =
      await this.prisma.client.orm.public.MarketplacePayment.where({
        status: 'VERIFYING',
      }).all();
    return Promise.all(
      payments.map(async (payment) => {
        const order = await this.findOrder(payment.orderId);
        const donor = await this.donorService.findById(order.donorId);
        return {
          payment,
          order,
          buyer: { name: donor.name, email: donor.email, phone: donor.phone },
        };
      }),
    );
  }

  async expireUnpaidOrders(now = new Date()) {
    const cutoff = now.getTime() - PAYMENT_EXPIRY_MS;
    const payments =
      await this.prisma.client.orm.public.MarketplacePayment.all();
    for (const payment of payments) {
      if (!['PENDING', 'REJECTED'].includes(payment.status)) continue;
      const deadlineBase =
        payment.status === 'REJECTED' ? payment.updatedAt : payment.createdAt;
      const deadline = Date.parse(deadlineBase);
      if (!Number.isFinite(deadline) || deadline > cutoff) continue;

      try {
        await this.prisma.client.transaction(async (tx) => {
          const currentPayment = await tx.orm.public.MarketplacePayment.first({
            orderId: payment.orderId,
          });
          const order = await tx.orm.public.MarketplaceOrder.first({
            id: payment.orderId,
          });
          if (!currentPayment || !order || order.status !== 'PENDING_PAYMENT') {
            return;
          }
          if (!['PENDING', 'REJECTED'].includes(currentPayment.status)) return;
          const currentDeadlineBase =
            currentPayment.status === 'REJECTED'
              ? currentPayment.updatedAt
              : currentPayment.createdAt;
          const currentDeadline = Date.parse(currentDeadlineBase);
          if (!Number.isFinite(currentDeadline) || currentDeadline > cutoff) {
            return;
          }

          const orderPlan = this.prisma.client.raw.sql`
            UPDATE "marketplaceOrder"
            SET "status" = 'CANCELLED'
            WHERE "id" = ${order.id}
              AND "status" = 'PENDING_PAYMENT'
            RETURNING "id"
          `
            .returnsRow({ id: 'pg/text@1' })
            .build();
          const [cancelled] = await tx.query(orderPlan);
          if (!cancelled) return;

          const paymentPlan = this.prisma.client.raw.sql`
            UPDATE "marketplacePayment"
            SET "status" = 'FAILED'
            WHERE "orderId" = ${order.id}
              AND "status" IN ('PENDING', 'REJECTED')
            RETURNING "id"
          `
            .returnsRow({ id: 'pg/text@1' })
            .build();
          const [expired] = await tx.query(paymentPlan);
          if (!expired) {
            throw new ConflictException(
              'Status pembayaran berubah saat pesanan kedaluwarsa.',
            );
          }
          await this.restoreOrderStock(order.id, tx);
        });
      } catch (error) {
        this.appLogger.error(
          'MarketplaceOrderService',
          'MARKETPLACE_PAYMENT_EXPIRY_FAILED',
          error,
          { orderId: payment.orderId },
        );
      }
    }
  }

  async verifyPayment(orderId: string) {
    return this.prisma.client.transaction(async (tx) => {
      const order = await this.findOrder(orderId, tx);
      const payment = await tx.orm.public.MarketplacePayment.first({
        orderId,
      });
      if (!payment || payment.status !== 'VERIFYING') {
        throw new ConflictException(
          'Pembayaran marketplace belum menunggu verifikasi.',
        );
      }
      const now = new Date().toISOString();
      const paymentPlan = this.prisma.client.raw.sql`
        UPDATE "marketplacePayment"
        SET "status" = 'PAID', "paidAt" = ${now}, "verifiedAt" = ${now}
        WHERE "orderId" = ${orderId}
          AND "status" = 'VERIFYING'
        RETURNING "id"
      `
        .returnsRow({ id: 'pg/text@1' })
        .build();
      const [verified] = await tx.query(paymentPlan);
      if (!verified) {
        throw new ConflictException('Pembayaran sudah berubah.');
      }
      const orderPlan = this.prisma.client.raw.sql`
        UPDATE "marketplaceOrder"
        SET "status" = 'PAID'
        WHERE "id" = ${order.id}
          AND "status" = 'PENDING_PAYMENT'
        RETURNING "id"
      `
        .returnsRow({ id: 'pg/text@1' })
        .build();
      const [paidOrder] = await tx.query(orderPlan);
      if (!paidOrder) {
        throw new ConflictException('Status pesanan sudah berubah.');
      }
      return this.findOrder(orderId, tx);
    });
  }

  async rejectPayment(orderId: string, reason: unknown) {
    if (typeof reason !== 'string' || !reason.trim()) {
      throw new BadRequestException('Alasan penolakan wajib diisi.');
    }
    const payment =
      await this.prisma.client.orm.public.MarketplacePayment.first({
        orderId,
      });
    if (!payment || payment.status !== 'VERIFYING') {
      throw new ConflictException(
        'Pembayaran marketplace belum menunggu verifikasi.',
      );
    }
    const rejectPlan = this.prisma.client.raw.sql`
      UPDATE "marketplacePayment"
      SET "status" = 'REJECTED', "rejectionReason" = ${reason.trim()}
      WHERE "orderId" = ${orderId}
        AND "status" = 'VERIFYING'
      RETURNING "id"
    `
      .returnsRow({ id: 'pg/text@1' })
      .build();
    const [rejected] = await this.prisma.client.transaction((tx) =>
      tx.query(rejectPlan),
    );
    if (!rejected) {
      throw new ConflictException('Pembayaran sudah berubah.');
    }
    return this.getPaymentForAdmin(orderId);
  }

  async getPaymentForAdmin(orderId: string) {
    const order = await this.findOrder(orderId);
    const payment =
      await this.prisma.client.orm.public.MarketplacePayment.first({ orderId });
    return { order, payment };
  }

  async findOrder(orderId: string, db: DbContext = this.prisma.client) {
    const order = await db.orm.public.MarketplaceOrder.first({ id: orderId });
    if (!order)
      throw new NotFoundException('Pesanan marketplace tidak ditemukan.');
    const [items, payment] = await Promise.all([
      db.orm.public.MarketplaceOrderItem.where({ orderId }).all(),
      db.orm.public.MarketplacePayment.first({ orderId }),
    ]);
    return { ...order, items, payment };
  }

  private async findOrderForDonor(
    donorId: string,
    orderId: string,
    db: DbContext = this.prisma.client,
  ) {
    const order = await db.orm.public.MarketplaceOrder.first({
      id: orderId,
      donorId,
    });
    if (!order)
      throw new NotFoundException('Pesanan marketplace tidak ditemukan.');
    return order;
  }

  private validateCartItemIds(value: unknown): string[] | null {
    if (value === undefined) return null;
    if (
      !Array.isArray(value) ||
      value.length === 0 ||
      !value.every(
        (id): id is string => typeof id === 'string' && Boolean(id.trim()),
      ) ||
      new Set(value).size !== value.length
    ) {
      throw new BadRequestException(
        'cartItemIds harus berupa daftar ID keranjang yang unik.',
      );
    }
    return value.map((id) => id.trim());
  }

  private validateDirectItems(value: unknown): CheckoutLine[] | null {
    if (value === undefined) return null;
    if (!Array.isArray(value) || value.length === 0) {
      throw new BadRequestException('Daftar item checkout tidak valid.');
    }
    const seen = new Set<string>();
    return value.map((entry) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        throw new BadRequestException('Item checkout tidak valid.');
      }
      const line = entry as Record<string, unknown>;
      if (typeof line.itemId !== 'string' || !line.itemId.trim()) {
        throw new BadRequestException('Item checkout wajib memiliki itemId.');
      }
      if (
        !Number.isSafeInteger(line.quantity) ||
        (line.quantity as number) < 1 ||
        (line.quantity as number) > MAX_QUANTITY
      ) {
        throw new BadRequestException('Jumlah item checkout tidak valid.');
      }
      if (
        line.variantId !== undefined &&
        (typeof line.variantId !== 'string' || !line.variantId.trim())
      ) {
        throw new BadRequestException('Varian item checkout tidak valid.');
      }
      const variantId =
        typeof line.variantId === 'string' ? line.variantId.trim() : undefined;
      const identity = `${line.itemId.trim()}:${variantId ?? 'BASE'}`;
      if (seen.has(identity)) {
        throw new BadRequestException(
          'Varian item yang sama tidak boleh dikirim lebih dari satu kali.',
        );
      }
      seen.add(identity);
      return {
        itemId: line.itemId.trim(),
        quantity: line.quantity as number,
        ...(variantId ? { variantId } : {}),
      };
    });
  }

  private validateAddress(data: CheckoutData) {
    const fields = [
      'recipientName',
      'phone',
      'address',
      'city',
      'province',
      'postalCode',
    ] as const;
    const result = {} as Record<(typeof fields)[number], string>;
    for (const field of fields) {
      const value = data[field];
      if (typeof value !== 'string' || !value.trim() || value.length > 500) {
        throw new BadRequestException(`${field} wajib diisi.`);
      }
      result[field] = value.trim();
    }
    const district = this.optionalAddressText(data.district, 'district');
    const addressDetails = this.optionalAddressText(
      data.addressDetails,
      'addressDetails',
    );
    const hasLatitude = data.latitude !== undefined;
    const hasLongitude = data.longitude !== undefined;
    if (hasLatitude !== hasLongitude) {
      throw new BadRequestException(
        'latitude dan longitude harus dikirim bersama.',
      );
    }

    let latitude: number | undefined;
    let longitude: number | undefined;
    if (hasLatitude && hasLongitude) {
      if (
        typeof data.latitude !== 'number' ||
        !Number.isFinite(data.latitude) ||
        data.latitude < -90 ||
        data.latitude > 90 ||
        typeof data.longitude !== 'number' ||
        !Number.isFinite(data.longitude) ||
        data.longitude < -180 ||
        data.longitude > 180
      ) {
        throw new BadRequestException('Koordinat alamat tidak valid.');
      }
      latitude = data.latitude;
      longitude = data.longitude;
    }

    return {
      ...result,
      ...(district ? { district } : {}),
      ...(addressDetails ? { addressDetails } : {}),
      ...(latitude !== undefined && longitude !== undefined
        ? { latitude, longitude }
        : {}),
    };
  }

  private optionalAddressText(value: unknown, field: string) {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string' || value.length > 500) {
      throw new BadRequestException(
        `${field} harus berupa teks maksimal 500 karakter.`,
      );
    }
    return value.trim() || null;
  }

  private generateOrderNumber() {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return `MP-${date}-${randomBytes(3).toString('hex').toUpperCase()}`;
  }

  private async assertCartUnchanged(
    donorId: string,
    cartItemIds: string[] | null,
    initialItems: Awaited<ReturnType<CartService['findSelectedItems']>>,
    tx: TxContext,
  ) {
    if (!cartItemIds) return;
    const currentItems = await this.cartService.findSelectedItems(
      donorId,
      cartItemIds,
      tx,
    );
    const changed = initialItems.some((before) => {
      const current = currentItems.find((entry) => entry.id === before.id);
      return (
        !current ||
        current.itemId !== before.itemId ||
        current.quantity !== before.quantity ||
        current.variantId !== before.variantId
      );
    });
    if (changed) {
      throw new ConflictException(
        'Keranjang berubah. Muat ulang keranjang sebelum checkout.',
      );
    }
  }

  private async restoreOrderStock(orderId: string, tx: TxContext) {
    const lines = await tx.orm.public.MarketplaceOrderItem.where({
      orderId,
    }).all();
    for (const line of lines) {
      if (!line.itemId) continue;
      const plan = line.variantId
        ? this.prisma.client.raw.sql`
            UPDATE "itemVariant"
            SET "stock" = "stock" + ${line.quantity}
            WHERE "id" = ${line.variantId}
              AND "itemId" = ${line.itemId}
            RETURNING "id"
          `
            .returnsRow({ id: 'pg/text@1' })
            .build()
        : this.prisma.client.raw.sql`
            UPDATE "item"
            SET "stock" = "stock" + ${line.quantity}
            WHERE "id" = ${line.itemId}
            RETURNING "id"
          `
            .returnsRow({ id: 'pg/text@1' })
            .build();
      await tx.query(plan);
    }
  }

  private runPaymentExpirySweep() {
    void this.expireUnpaidOrders().catch((error: unknown) => {
      this.appLogger.error(
        'MarketplaceOrderService',
        'MARKETPLACE_PAYMENT_EXPIRY_SWEEP_FAILED',
        error,
      );
    });
  }
}
