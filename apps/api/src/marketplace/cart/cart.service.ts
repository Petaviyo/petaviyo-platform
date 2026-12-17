import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { isUniqueViolation } from '../../prisma/db-errors.js';
import type { DbContext } from '../../prisma/db-context.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ItemService } from '../../catalog/item/item.service.js';
import { DonorService } from '../../feedcare/donor/donor.service.js';

const MAX_QUANTITY = 2_147_483_647;

function toMinorUnits(value: string | number) {
  const [whole, fraction = ''] = String(value).split('.');
  return BigInt(whole) * 100n + BigInt((fraction + '00').slice(0, 2));
}

function fromMinorUnits(value: bigint) {
  const whole = value / 100n;
  const fraction = String(value % 100n).padStart(2, '0');
  return `${whole}.${fraction}`;
}

@Injectable()
export class CartService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly donorService: DonorService,
    private readonly itemService: ItemService,
  ) {}

  async getCart(donorId: string) {
    const cart = await this.getOrCreateCart(donorId);
    const cartItems = await this.prisma.client.orm.public.CartItem.where({
      cartId: cart.id,
    }).all();

    const lines = await Promise.all(
      cartItems.map(async (cartItem) => {
        try {
          const item = await this.itemService.findOne(cartItem.itemId);
          const storedVariant = cartItem.variantId
            ? item.variants.find(
                (candidate) => candidate.id === cartItem.variantId,
              )
            : undefined;
          const variant = storedVariant?.isActive ? storedVariant : undefined;
          const hasVariants = item.variants.some(
            (candidate) => candidate.isActive,
          );
          const stock = cartItem.variantId
            ? (variant?.stock ?? 0)
            : hasVariants
              ? 0
              : item.stock;
          const price = storedVariant?.price ?? item.price;
          const available =
            item.isActive &&
            item.itemType === 'PRODUCT' &&
            (cartItem.variantId
              ? Boolean(variant)
              : !hasVariants) &&
            stock >= cartItem.quantity;
          const lineTotal =
            toMinorUnits(price) * BigInt(cartItem.quantity);
          const variantUnavailable = cartItem.variantId
            ? !variant
            : hasVariants;
          const availabilityMessage = available
            ? null
            : variantUnavailable
              ? 'Varian produk sudah tidak tersedia.'
              : stock < 1
                ? 'Stok produk habis.'
                : stock < cartItem.quantity
                  ? `Stok tersisa ${stock}. Kurangi jumlah sebelum checkout.`
                  : 'Produk sudah tidak tersedia.';
          return {
            id: cartItem.id,
            itemId: item.id,
            quantity: cartItem.quantity,
            isSelected: cartItem.isSelected,
            isAvailable: available,
            availabilityMessage,
            item: {
              id: item.id,
              name: item.name,
              itemCode: item.itemCode,
              price: String(price),
              imageUrl: item.imageUrl,
              stock,
              variantId: variant?.id ?? cartItem.variantId,
              variantName: storedVariant?.name ?? null,
              ownerType: item.ownerType,
              ownerId: item.ownerId,
            },
            lineTotal: fromMinorUnits(lineTotal),
          };
        } catch (error) {
          if (!(error instanceof NotFoundException)) throw error;
          return null;
        }
      }),
    );

    const validLines = lines.filter((line) => line !== null);
    const selectedLines = validLines.filter(
      (line) => line.isSelected && line.isAvailable,
    );
    const selectedSubtotal = selectedLines.reduce(
      (sum, line) => sum + toMinorUnits(line.lineTotal),
      0n,
    );

    return {
      id: cart.id,
      donorId: cart.donorId,
      items: validLines,
      itemCount: validLines.reduce((sum, line) => sum + line.quantity, 0),
      selectedItemCount: selectedLines.reduce(
        (sum, line) => sum + line.quantity,
        0,
      ),
      selectedSubtotal: fromMinorUnits(selectedSubtotal),
    };
  }

  async findSelectedItems(
    donorId: string,
    ids: string[],
    db: DbContext = this.prisma.client,
  ) {
    const cart = await db.orm.public.Cart.first({ donorId });
    if (!cart) throw new NotFoundException('Keranjang tidak ditemukan.');
    const items = await db.orm.public.CartItem.where({
      cartId: cart.id,
    }).all();
    const selected = ids.map((id) => items.find((item) => item.id === id));
    if (
      selected.some((item) => !item || !item.isSelected) ||
      selected.length !== ids.length
    ) {
      throw new BadRequestException(
        'Pilih item keranjang yang valid sebelum checkout.',
      );
    }
    return selected.filter((item) => item !== undefined);
  }

  async removeSelectedItems(
    donorId: string,
    ids: string[],
    db: DbContext = this.prisma.client,
  ) {
    const items = await this.findSelectedItems(donorId, ids, db);
    for (const item of items) {
      await db.orm.public.CartItem.where({
        id: item.id,
        cartId: item.cartId,
      }).delete();
    }
  }

  async addItem(
    donorId: string,
    itemId: unknown,
    quantity: unknown = 1,
    variantIdValue?: unknown,
  ) {
    if (typeof itemId !== 'string' || !itemId.trim()) {
      throw new BadRequestException('Item wajib dipilih.');
    }
    if (
      variantIdValue !== undefined &&
      variantIdValue !== null &&
      (typeof variantIdValue !== 'string' || !variantIdValue.trim())
    ) {
      throw new BadRequestException('Varian produk tidak valid.');
    }
    this.validateQuantity(quantity);
    const variantId =
      typeof variantIdValue === 'string' ? variantIdValue.trim() : null;

    const [cart, item] = await Promise.all([
      this.getOrCreateCart(donorId),
      this.itemService.findPurchasableProduct(itemId.trim(), variantId),
    ]);
    if (quantity > item.stock) {
      throw new ConflictException(`Stok produk hanya tersedia ${item.stock}.`);
    }
    const variantKey = variantId ?? 'BASE';

    for (let attempt = 0; attempt < 3; attempt++) {
      const existing = await this.prisma.client.orm.public.CartItem.first({
        cartId: cart.id,
        itemId: item.id,
        variantKey,
      });

      if (existing) {
        const plan = variantId
          ? this.prisma.client.raw.sql`
              UPDATE "cartItem"
              SET "quantity" = "quantity" + ${quantity}
              WHERE "id" = ${existing.id}
                AND "quantity" + ${quantity} <= (
                  SELECT "stock" FROM "itemVariant"
                  WHERE "id" = ${variantId} AND "isActive" = TRUE
                )
              RETURNING "id"
            `
              .returnsRow({ id: 'pg/text@1' })
              .build()
          : this.prisma.client.raw.sql`
              UPDATE "cartItem"
              SET "quantity" = "quantity" + ${quantity}
              WHERE "id" = ${existing.id}
                AND "quantity" + ${quantity} <= (
                  SELECT "stock" FROM "item" WHERE "id" = ${item.id}
                )
                AND NOT EXISTS (
                  SELECT 1 FROM "itemVariant"
                  WHERE "itemId" = ${item.id} AND "isActive" = TRUE
                )
              RETURNING "id"
            `
              .returnsRow({ id: 'pg/text@1' })
              .build();

        const [updated] = await this.prisma.client.transaction((tx) =>
          tx.query(plan),
        );
        if (!updated) {
          throw new ConflictException(
            'Jumlah yang diminta melebihi stok yang tersedia.',
          );
        }
        return this.getCart(donorId);
      }

      try {
        await this.prisma.client.orm.public.CartItem.create({
          cartId: cart.id,
          itemId: item.id,
          variantId,
          variantKey,
          quantity,
          isSelected: true,
        });
        return this.getCart(donorId);
      } catch (error) {
        if (
          !isUniqueViolation(error, 'cartId_itemId_variantKey') ||
          attempt === 2
        )
          throw error;
      }
    }

    throw new ConflictException(
      'Item belum dapat ditambahkan. Silakan coba kembali.',
    );
  }

  async updateItem(
    donorId: string,
    cartItemId: string,
    update: { quantity?: unknown; isSelected?: unknown },
  ) {
    const cart = await this.getOrCreateCart(donorId);
    const cartItem = await this.prisma.client.orm.public.CartItem.first({
      id: cartItemId,
      cartId: cart.id,
    });
    if (!cartItem)
      throw new NotFoundException('Item keranjang tidak ditemukan.');

    const patch: { quantity?: number; isSelected?: boolean } = {};
    if (update.quantity !== undefined) {
      this.validateQuantity(update.quantity);
      const item = await this.itemService.findPurchasableProduct(
        cartItem.itemId,
        cartItem.variantId,
      );
      if (update.quantity > item.stock) {
        throw new ConflictException(
          `Stok produk hanya tersedia ${item.stock}.`,
        );
      }
      patch.quantity = update.quantity;
    }
    if (update.isSelected !== undefined) {
      if (typeof update.isSelected !== 'boolean') {
        throw new BadRequestException(
          'isSelected harus berupa true atau false.',
        );
      }
      if (update.isSelected) {
        const item = await this.itemService.findPurchasableProduct(
          cartItem.itemId,
          cartItem.variantId,
        );
        if (item.stock < cartItem.quantity) {
          throw new ConflictException(
            'Jumlah item melebihi stok. Kurangi jumlah sebelum memilih checkout.',
          );
        }
      }
      patch.isSelected = update.isSelected;
    }
    if (!Object.keys(patch).length) {
      throw new BadRequestException(
        'Kirim quantity atau isSelected untuk diperbarui.',
      );
    }

    await this.prisma.client.orm.public.CartItem.where({
      id: cartItem.id,
    }).update(patch);
    return this.getCart(donorId);
  }

  async updateSelection(donorId: string, selected: unknown) {
    if (typeof selected !== 'boolean') {
      throw new BadRequestException('selected harus berupa true atau false.');
    }
    const cart = await this.getOrCreateCart(donorId);
    const cartItems = await this.prisma.client.orm.public.CartItem.where({
      cartId: cart.id,
    }).all();

    if (selected) {
      const available = await Promise.all(
        cartItems.map(async (cartItem) => {
          const item = await this.itemService.findPurchasableProduct(
            cartItem.itemId,
            cartItem.variantId,
          );
          return (
            item.stock >= cartItem.quantity
          );
        }),
      );
      if (available.some((value) => !value)) {
        throw new ConflictException(
          'Ada item yang stoknya tidak cukup. Periksa item tersebut sebelum memilih semua.',
        );
      }
    }

    await this.prisma.client.orm.public.CartItem.where({
      cartId: cart.id,
    }).updateAll({ isSelected: selected });
    return this.getCart(donorId);
  }

  async removeItem(donorId: string, cartItemId: string) {
    const cart = await this.getOrCreateCart(donorId);
    const removed = await this.prisma.client.orm.public.CartItem.where({
      id: cartItemId,
      cartId: cart.id,
    }).delete();
    if (!removed)
      throw new NotFoundException('Item keranjang tidak ditemukan.');
    return this.getCart(donorId);
  }

  private async getOrCreateCart(donorId: string) {
    const donor = await this.donorService.findById(donorId);
    const existing = await this.prisma.client.orm.public.Cart.first({
      donorId: donor.id,
    });
    if (existing) return existing;

    try {
      return await this.prisma.client.orm.public.Cart.create({
        donorId: donor.id,
      });
    } catch (error) {
      if (!isUniqueViolation(error, 'donorId')) throw error;
      const createdByConcurrentRequest =
        await this.prisma.client.orm.public.Cart.first({ donorId: donor.id });
      if (createdByConcurrentRequest) return createdByConcurrentRequest;
      throw error;
    }
  }

  private validateQuantity(quantity: unknown): asserts quantity is number {
    if (
      !Number.isSafeInteger(quantity) ||
      (quantity as number) < 1 ||
      (quantity as number) > MAX_QUANTITY
    ) {
      throw new BadRequestException(
        `Jumlah harus bilangan bulat 1 sampai ${MAX_QUANTITY}.`,
      );
    }
  }
}
