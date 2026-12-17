import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { randomBytes } from 'node:crypto';

import { AppLoggerService } from '../../common/logging/app-logger.service.js';
import { AuditLogService } from '../../common/logging/audit-log.service.js';
import type { TxContext } from '../../prisma/db-context.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateItemDto, ItemVariantDto } from './dto/create-item.dto.js';

@Injectable()
export class ItemService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly appLogger: AppLoggerService,
    private readonly auditLog: AuditLogService,
  ) {}

  // GET: Daftar Item
  async findAll() {
    const [items, specifications, variants] = await Promise.all([
      this.prisma.client.orm.public.Item.all(),
      this.prisma.client.orm.public.ItemSpecification.all(),
      this.prisma.client.orm.public.ItemVariant.all(),
    ]);

    return items.map((item) => ({
      ...item,
      specifications: specifications.filter(
        (specification) => specification.itemId === item.id,
      ),
      variants: variants.filter((variant) => variant.itemId === item.id),
    }));
  }

  async findFeedCareItems() {
    const items = await this.prisma.client.orm.public.Item.all();
    return items.filter(
      (item) =>
        item.isActive &&
        item.ownerType === 'PETHUB' &&
        item.itemType === 'PRODUCT',
    );
  }

  async findStockItems() {
    const items = await this.prisma.client.orm.public.Item.all();
    return items.filter((item) => item.itemType === 'PRODUCT');
  }

  async findAvailableProducts(
    filters: {
      categoryId?: string;
      subcategoryId?: string;
      search?: string;
    } = {},
  ) {
    const items = await this.prisma.client.orm.public.Item.all();
    const search = filters.search?.trim().toLocaleLowerCase();
    const availableItems = items.filter(
      (item) =>
        item.isActive &&
        item.itemType === 'PRODUCT' &&
        (!filters.categoryId || item.categoryId === filters.categoryId) &&
        (!filters.subcategoryId ||
          item.subcategoryId === filters.subcategoryId) &&
        (!search ||
          item.name.toLocaleLowerCase().includes(search) ||
          item.description?.toLocaleLowerCase().includes(search)),
    );
    const availableItemIds = new Set(availableItems.map((item) => item.id));
    const variants =
      availableItemIds.size === 0
        ? []
        : (await this.prisma.client.orm.public.ItemVariant.all()).filter(
            (variant) =>
              availableItemIds.has(variant.itemId) && variant.isActive,
          );
    const [reviews, orders, orderItems] = await Promise.all([
      this.prisma.client.orm.public.ProductReview.all(),
      this.prisma.client.orm.public.MarketplaceOrder.all(),
      this.prisma.client.orm.public.MarketplaceOrderItem.all(),
    ]);
    const paidOrderIds = new Set(
      orders
        .filter((order) => order.status === 'PAID')
        .map((order) => order.id),
    );
    const salesByItem = new Map<string, number>();
    for (const orderItem of orderItems) {
      if (orderItem.itemId && paidOrderIds.has(orderItem.orderId)) {
        salesByItem.set(
          orderItem.itemId,
          (salesByItem.get(orderItem.itemId) ?? 0) + orderItem.quantity,
        );
      }
    }

    return availableItems.map((item) => {
      const itemVariants = variants.filter(
        (variant) => variant.itemId === item.id,
      );
      const itemReviews = reviews.filter((review) => review.itemId === item.id);
      const reviewCount = itemReviews.length;
      const averageRating =
        reviewCount === 0
          ? null
          : Math.round(
              (itemReviews.reduce((sum, review) => sum + review.rating, 0) /
                reviewCount) *
                100,
            ) / 100;
      const marketplaceStats = {
        averageRating,
        reviewCount,
        soldCount: salesByItem.get(item.id) ?? 0,
      };
      if (itemVariants.length === 0) {
        return { ...item, ...marketplaceStats, variants: [] };
      }
      return {
        ...item,
        ...marketplaceStats,
        price: itemVariants
          .map((variant) => variant.price)
          .sort((left, right) => Number(left) - Number(right))[0],
        stock: itemVariants.reduce((sum, variant) => sum + variant.stock, 0),
        variants: itemVariants,
      };
    });
  }

  async findMarketplaceCategories() {
    const [categories, subcategories] = await Promise.all([
      this.prisma.client.orm.public.Category.all(),
      this.prisma.client.orm.public.Subcategory.all(),
    ]);
    return categories
      .filter((category) => category.isActive)
      .map((category) => ({
        ...category,
        subcategories: subcategories.filter(
          (subcategory) =>
            subcategory.categoryId === category.id && subcategory.isActive,
        ),
      }));
  }

  async findPurchasableProduct(id: string, variantId?: string | null) {
    const item = await this.findOne(id);
    if (!item.isActive || item.itemType !== 'PRODUCT') {
      throw new NotFoundException(
        'Produk tidak ditemukan atau tidak tersedia.',
      );
    }
    const activeVariants = item.variants.filter((variant) => variant.isActive);
    if (activeVariants.length > 0) {
      if (!variantId) {
        throw new BadRequestException('Pilih varian produk terlebih dahulu.');
      }
      const variant = activeVariants.find(
        (candidate) => candidate.id === variantId,
      );
      if (!variant) {
        throw new BadRequestException('Varian produk tidak tersedia.');
      }
      if (variant.stock < 1) {
        throw new ConflictException('Varian produk sedang habis.');
      }
      return { ...item, price: variant.price, stock: variant.stock, variant };
    }
    if (variantId) {
      throw new BadRequestException('Produk ini tidak memiliki varian aktif.');
    }
    if (item.stock < 1) {
      throw new ConflictException('Produk sedang habis.');
    }
    return item;
  }

  async findMerchantOwnerIds() {
    const items = await this.prisma.client.orm.public.Item.all();
    return [
      ...new Set(
        items
          .filter(
            (item) => item.ownerType === 'MERCHANT' && item.ownerId?.trim(),
          )
          .map((item) => item.ownerId!.trim()),
      ),
    ].sort((left, right) => left.localeCompare(right));
  }

  async updateStock(id: string, stock: number) {
    if (!Number.isInteger(stock) || stock < 0) {
      throw new BadRequestException(
        'Stok harus berupa bilangan bulat nol atau lebih.',
      );
    }

    const currentItem = await this.findOne(id);
    if (currentItem.variants.some((variant) => variant.isActive)) {
      throw new BadRequestException(
        'Atur stok melalui masing-masing varian produk.',
      );
    }
    const updatedItem = await this.prisma.client.orm.public.Item.where({
      id,
    }).update({ stock });

    if (!updatedItem) {
      throw new NotFoundException('Item tidak ditemukan');
    }

    await this.auditLog.log({
      action: 'ITEM_STOCK_UPDATED',
      entity: 'Item',
      entityId: id,
      oldValue: { stock: currentItem.stock },
      newValue: { stock: updatedItem.stock },
    });

    return updatedItem;
  }

  async restock(id: string, quantityToAdd: number) {
    if (!Number.isSafeInteger(quantityToAdd) || quantityToAdd <= 0) {
      throw new BadRequestException(
        'Jumlah stok yang ditambahkan harus berupa bilangan bulat lebih dari nol.',
      );
    }

    const currentItem = await this.findOne(id);
    if (currentItem.itemType !== 'PRODUCT') {
      throw new BadRequestException(
        'Stok hanya dapat ditambahkan untuk item bertipe Product.',
      );
    }
    if (currentItem.variants.some((variant) => variant.isActive)) {
      throw new BadRequestException(
        'Atur stok melalui masing-masing varian produk.',
      );
    }

    const plan = this.prisma.client.raw.sql`
      UPDATE "item"
      SET "stock" = "stock" + ${quantityToAdd}
      WHERE "id" = ${id}
        AND "itemType" = 'PRODUCT'
        AND "stock" <= ${2147483647 - quantityToAdd}
      RETURNING "stock"
    `
      .returnsRow({ stock: 'pg/int4@1' })
      .build();

    return this.prisma.client.transaction(async (tx) => {
      const [updated] = await tx.query(plan);
      if (!updated) {
        throw new ConflictException(
          'Stok tidak dapat ditambahkan. Periksa item dan batas jumlah stok.',
        );
      }

      await this.auditLog.log(
        {
          action: 'ITEM_STOCK_RESTOCKED',
          entity: 'Item',
          entityId: id,
          oldValue: { stock: updated.stock - quantityToAdd },
          newValue: { stock: updated.stock },
        },
        tx,
      );

      return { ...currentItem, stock: updated.stock };
    });
  }

  async adjustVariantStock(
    itemId: string,
    variantId: string,
    adjustment: number,
  ) {
    if (
      !Number.isSafeInteger(adjustment) ||
      adjustment === 0 ||
      Math.abs(adjustment) > 2_147_483_647
    ) {
      throw new BadRequestException(
        'Perubahan stok varian harus berupa bilangan bulat bukan nol.',
      );
    }

    const item = await this.findOne(itemId);
    if (item.itemType !== 'PRODUCT') {
      throw new BadRequestException(
        'Stok varian hanya dapat diubah untuk item bertipe Product.',
      );
    }
    const variant = item.variants.find(
      (candidate) => candidate.id === variantId && candidate.isActive,
    );
    if (!variant) {
      throw new NotFoundException(
        'Varian aktif tidak ditemukan pada produk tersebut.',
      );
    }

    const plan =
      adjustment > 0
        ? this.prisma.client.raw.sql`
            UPDATE "itemVariant"
            SET "stock" = "stock" + ${adjustment}
            WHERE "id" = ${variantId}
              AND "itemId" = ${itemId}
              AND "isActive" = TRUE
              AND "stock" <= ${2_147_483_647 - adjustment}
            RETURNING "stock"
          `
            .returnsRow({ stock: 'pg/int4@1' })
            .build()
        : this.prisma.client.raw.sql`
            UPDATE "itemVariant"
            SET "stock" = "stock" + ${adjustment}
            WHERE "id" = ${variantId}
              AND "itemId" = ${itemId}
              AND "isActive" = TRUE
              AND "stock" >= ${-adjustment}
            RETURNING "stock"
          `
            .returnsRow({ stock: 'pg/int4@1' })
            .build();

    return this.prisma.client.transaction(async (tx) => {
      const [updated] = await tx.query(plan);
      if (!updated) {
        throw new ConflictException(
          adjustment > 0
            ? 'Stok varian tidak dapat ditambah karena batas maksimum atau data berubah.'
            : 'Stok varian tidak cukup untuk dikurangi.',
        );
      }

      await this.auditLog.log(
        {
          action:
            adjustment > 0
              ? 'ITEM_VARIANT_STOCK_RESTOCKED'
              : 'ITEM_VARIANT_STOCK_REDUCED',
          entity: 'ItemVariant',
          entityId: variantId,
          oldValue: { itemId, stock: updated.stock - adjustment },
          newValue: { itemId, stock: updated.stock },
        },
        tx,
      );

      return { ...variant, stock: updated.stock };
    });
  }

  async reserveFeedCareStock(id: string, db: TxContext, quantity = 1) {
    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
      throw new BadRequestException(
        'Jumlah stok yang dipesan harus berupa bilangan bulat lebih dari nol.',
      );
    }

    const item = await this.findFeedCareItemById(id);
    const plan = this.prisma.client.raw.sql`
      UPDATE "item"
      SET "stock" = "stock" - ${quantity}
      WHERE "id" = ${id}
        AND "stock" >= ${quantity}
        AND "isActive" = TRUE
        AND "ownerType" = 'PETHUB'
        AND "itemType" = 'PRODUCT'
    `
      .affectedCount()
      .build();
    const result = await db.execute(plan);

    if (result.affectedRows !== 1) {
      throw new ConflictException(
        'Stok item habis atau sudah berubah. Silakan pilih item lain.',
      );
    }

    return item;
  }

  async releaseFeedCareStock(id: string, quantity: number, db: TxContext) {
    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
      throw new BadRequestException(
        'Jumlah stok yang dikembalikan harus berupa bilangan bulat lebih dari nol.',
      );
    }

    const plan = this.prisma.client.raw.sql`
      UPDATE "item"
      SET "stock" = "stock" + ${quantity}
      WHERE "id" = ${id}
        AND "stock" <= ${2147483647 - quantity}
      RETURNING "stock"
    `
      .returnsRow({ stock: 'pg/int4@1' })
      .build();
    const [updated] = await db.query(plan);

    if (!updated) {
      throw new ConflictException(
        'Stok item gagal dikembalikan. Periksa item dan batas jumlah stok.',
      );
    }

    await this.auditLog.log(
      {
        action: 'ITEM_STOCK_RESTORED',
        entity: 'Item',
        entityId: id,
        oldValue: { stock: updated.stock - quantity },
        newValue: { stock: updated.stock },
      },
      db,
    );

    return updated.stock;
  }

  async findFeedCareItemById(id: string) {
    const item = await this.prisma.client.orm.public.Item.first({ id });
    if (
      !item ||
      !item.isActive ||
      item.ownerType !== 'PETHUB' ||
      item.itemType !== 'PRODUCT'
    ) {
      throw new NotFoundException(
        'Item FeedCare tidak ditemukan atau tidak tersedia.',
      );
    }
    return item;
  }

  // GET: Detail Item
  async findOne(id: string) {
    const item = await this.prisma.client.orm.public.Item.first({ id });

    if (!item) {
      throw new NotFoundException('Item tidak ditemukan');
    }

    const [specifications, variants] = await Promise.all([
      this.prisma.client.orm.public.ItemSpecification.all(),
      this.prisma.client.orm.public.ItemVariant.where({ itemId: id }).all(),
    ]);

    return {
      ...item,
      specifications: specifications.filter(
        (specification) => specification.itemId === item.id,
      ),
      variants,
    };
  }

  async findMarketplaceProduct(id: string) {
    const item = await this.findOne(id);
    const [category, subcategory] = await Promise.all([
      this.prisma.client.orm.public.Category.first({ id: item.categoryId }),
      this.prisma.client.orm.public.Subcategory.first({
        id: item.subcategoryId,
      }),
    ]);
    return {
      ...item,
      variants: item.variants.filter((variant) => variant.isActive),
      category,
      subcategory,
    };
  }

  // POST: Create Item
  async create(data: CreateItemDto) {
    if (!data.name?.trim() || !data.categoryId || !data.subcategoryId) {
      throw new BadRequestException(
        'Name, Category, dan Subcategory wajib diisi',
      );
    }

    // Validasi Decimal Price
    this.validatePrice(data.price);

    const ownerType = data.ownerType ?? 'PETHUB';
    this.validateOwnership(ownerType, data.ownerId);

    const specificationsInput = data.specifications ?? [];

    this.validateSpecifications(specificationsInput);
    this.validateVariants(data.variants, data.itemType ?? 'PRODUCT');

    await this.validateCategory(data.categoryId, data.subcategoryId);

    // Item Code dibuat otomatis oleh backend
    const itemCode = await this.generateItemCode();

    const { item, specifications, variants } =
      await this.prisma.client.transaction(async (tx) => {
        const item = await tx.orm.public.Item.create({
          itemCode,
          name: data.name.trim(),
          itemType: data.itemType ?? 'PRODUCT',
          description: data.description?.trim() ?? null,
          price: data.price,
          imageUrl: data.imageUrl ?? null,
          categoryId: data.categoryId,
          subcategoryId: data.subcategoryId,
          ownerType,
          ownerId: ownerType === 'MERCHANT' ? data.ownerId!.trim() : null,
        });
        const specifications = [];
        for (const specification of specificationsInput) {
          specifications.push(
            await tx.orm.public.ItemSpecification.create({
              itemId: item.id,
              name: specification.name.trim(),
              value: specification.value.trim(),
            }),
          );
        }
        const variants = [];
        for (const variant of data.variants ?? []) {
          variants.push(
            await tx.orm.public.ItemVariant.create({
              itemId: item.id,
              name: variant.name.trim(),
              price: variant.price,
              stock: variant.stock,
            }),
          );
        }
        return { item, specifications, variants };
      });

    this.appLogger.info('ItemService', 'ITEM_CREATED', {
      itemId: item.id,
      itemCode: item.itemCode,
      itemName: item.name,
    });

    await this.auditLog.log({
      action: 'ITEM_CREATED',
      entity: 'Item',
      entityId: item.id,
      newValue: {
        ...item,
        specifications,
        variants,
      },
    });

    return {
      ...item,
      specifications,
      variants,
    };
  }

  // PUT: Update Item
  async update(id: string, data: Partial<CreateItemDto>) {
    const currentItem = await this.findOne(id);

    // Item Code bersifat immutable
    if (data.itemCode !== undefined && data.itemCode !== currentItem.itemCode) {
      throw new BadRequestException('Item Code tidak dapat diubah');
    }

    if (data.name !== undefined && !data.name.trim()) {
      throw new BadRequestException('Nama Item wajib diisi');
    }

    const resultingOwnerType = data.ownerType ?? currentItem.ownerType;
    const resultingOwnerId = data.ownerId ?? currentItem.ownerId ?? undefined;
    const resultingItemType = data.itemType ?? currentItem.itemType;
    this.validateOwnership(resultingOwnerType, resultingOwnerId);
    if (
      resultingItemType !== 'PRODUCT' &&
      currentItem.variants.some((variant) => variant.isActive) &&
      data.variants === undefined
    ) {
      throw new BadRequestException(
        'Nonaktifkan varian sebelum mengubah tipe item.',
      );
    }

    // Validasi Decimal Price
    if (data.price !== undefined) {
      this.validatePrice(data.price);
    }

    // Validasi Category dan Subcategory
    const categoryId = data.categoryId ?? currentItem.categoryId;
    const subcategoryId = data.subcategoryId ?? currentItem.subcategoryId;

    await this.validateCategory(categoryId, subcategoryId);

    // Validasi specifications
    if (data.specifications !== undefined) {
      this.validateSpecifications(data.specifications);
    }
    if (data.variants !== undefined) {
      this.validateVariants(data.variants, resultingItemType);
    }

    const updatedItem = await this.prisma.client.orm.public.Item.where({
      id,
    }).update({
      ...(data.name !== undefined && {
        name: data.name.trim(),
      }),
      ...(data.itemType !== undefined && {
        itemType: data.itemType,
      }),
      ...(data.description !== undefined && {
        description: data.description?.trim() || null,
      }),
      ...(data.price !== undefined && {
        price: data.price,
      }),
      ...(data.imageUrl !== undefined && {
        imageUrl: data.imageUrl,
      }),
      ...(data.categoryId !== undefined && {
        categoryId: data.categoryId,
      }),
      ...(data.subcategoryId !== undefined && {
        subcategoryId: data.subcategoryId,
      }),
      ...(data.ownerType !== undefined && {
        ownerType: data.ownerType,
      }),
      ...((data.ownerType !== undefined || data.ownerId !== undefined) && {
        ownerId:
          resultingOwnerType === 'MERCHANT' ? resultingOwnerId!.trim() : null,
      }),
    });

    if (!updatedItem) {
      throw new NotFoundException('Item tidak ditemukan');
    }

    if (data.variants !== undefined) {
      await this.updateVariants(id, data.variants);
    }

    // Ganti specifications jika field dikirim
    if (data.specifications !== undefined) {
      await this.prisma.client.orm.public.ItemSpecification.where({
        itemId: id,
      }).deleteAll();

      for (const specification of data.specifications) {
        await this.prisma.client.orm.public.ItemSpecification.create({
          itemId: id,
          name: specification.name.trim(),
          value: specification.value.trim(),
        });
      }
    }

    const updatedData = await this.findOne(id);

    this.appLogger.info('ItemService', 'ITEM_UPDATED', {
      itemId: id,
      itemCode: updatedData.itemCode,
    });

    await this.auditLog.log({
      action: 'ITEM_UPDATED',
      entity: 'Item',
      entityId: id,
      oldValue: currentItem,
      newValue: updatedData,
    });

    return updatedData;
  }

  // PATCH: Aktif / Nonaktif Item
  async updateStatus(id: string, isActive: boolean) {
    const currentItem = await this.findOne(id);

    const updatedItem = await this.prisma.client.orm.public.Item.where({
      id,
    }).update({ isActive });

    if (!updatedItem) {
      throw new NotFoundException('Item tidak ditemukan');
    }

    const updatedData = await this.findOne(id);

    this.appLogger.info('ItemService', 'ITEM_STATUS_CHANGED', {
      itemId: id,
      itemCode: updatedData.itemCode,
      isActive,
    });

    await this.auditLog.log({
      action: 'ITEM_STATUS_CHANGED',
      entity: 'Item',
      entityId: id,
      oldValue: {
        isActive: currentItem.isActive,
      },
      newValue: {
        isActive: updatedData.isActive,
      },
    });

    return updatedData;
  }

  // DELETE: Hapus Item dan Specifications
  async remove(id: string) {
    const currentItem = await this.findOne(id);

    await this.prisma.client.orm.public.ItemSpecification.where({
      itemId: id,
    }).deleteAll();

    const deletedItem = await this.prisma.client.orm.public.Item.where({
      id,
    }).delete();

    if (!deletedItem) {
      throw new NotFoundException('Item gagal dihapus');
    }

    this.appLogger.info('ItemService', 'ITEM_DELETED', {
      itemId: deletedItem.id,
      itemCode: deletedItem.itemCode,
    });

    await this.auditLog.log({
      action: 'ITEM_DELETED',
      entity: 'Item',
      entityId: id,
      oldValue: currentItem,
    });

    return {
      message: 'Item berhasil dihapus',
      id: deletedItem.id,
      itemCode: deletedItem.itemCode,
    };
  }

  // Helper: Generate Item Code Otomatis
  private async generateItemCode(): Promise<string> {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');

    for (let attempt = 0; attempt < 5; attempt++) {
      const randomCode = randomBytes(3).toString('hex').toUpperCase();

      const itemCode = `ITM-${date}-${randomCode}`;

      const existingItem = await this.prisma.client.orm.public.Item.first({
        itemCode,
      });

      if (!existingItem) {
        return itemCode;
      }
    }

    throw new ConflictException(
      'Gagal membuat Item Code. Silakan coba kembali.',
    );
  }

  // Helper: Validasi Category dan Subcategory
  private async validateCategory(categoryId: string, subcategoryId: string) {
    const category = await this.prisma.client.orm.public.Category.first({
      id: categoryId,
    });

    if (!category || !category.isActive) {
      throw new BadRequestException('Category tidak valid atau tidak aktif');
    }

    const subcategory = await this.prisma.client.orm.public.Subcategory.first({
      id: subcategoryId,
    });

    if (
      !subcategory ||
      !subcategory.isActive ||
      subcategory.categoryId !== categoryId
    ) {
      throw new BadRequestException(
        'Subcategory tidak valid untuk Category yang dipilih',
      );
    }
  }

  // Helper: Validasi Decimal Price (maksimal 5 angka desimal)
  private validatePrice(price: string) {
    if (typeof price !== 'string' || !/^\d+(?:\.\d{1,2})?$/.test(price)) {
      throw new BadRequestException(
        'Price harus berupa angka nol atau lebih dengan maksimal 2 angka desimal',
      );
    }
  }

  // Helper: Validasi Dynamic Specifications
  private validateSpecifications(
    specifications: CreateItemDto['specifications'],
  ) {
    for (const specification of specifications ?? []) {
      if (!specification.name?.trim() || !specification.value?.trim()) {
        throw new BadRequestException(
          'Nama dan nilai specification wajib diisi',
        );
      }
    }
  }

  private validateVariants(
    variants: ItemVariantDto[] | undefined,
    itemType: string,
  ) {
    if (variants === undefined) return;
    if (!Array.isArray(variants) || variants.length > 100) {
      throw new BadRequestException('Daftar varian produk tidak valid.');
    }
    if (variants.length > 0 && itemType !== 'PRODUCT') {
      throw new BadRequestException(
        'Varian hanya dapat digunakan pada produk.',
      );
    }

    const names = new Set<string>();
    const ids = new Set<string>();
    for (const variant of variants) {
      if (
        !variant ||
        typeof variant !== 'object' ||
        typeof variant.name !== 'string' ||
        !variant.name.trim()
      ) {
        throw new BadRequestException('Nama setiap varian wajib diisi.');
      }
      const normalizedName = variant.name.trim().toLocaleLowerCase();
      if (names.has(normalizedName)) {
        throw new BadRequestException('Nama varian tidak boleh duplikat.');
      }
      names.add(normalizedName);
      this.validatePrice(variant.price);
      if (
        !Number.isSafeInteger(variant.stock) ||
        variant.stock < 0 ||
        variant.stock > 2_147_483_647
      ) {
        throw new BadRequestException(
          'Stok varian harus berupa bilangan bulat nol atau lebih.',
        );
      }
      if (
        variant.id !== undefined &&
        (typeof variant.id !== 'string' || !variant.id.trim())
      ) {
        throw new BadRequestException('ID varian tidak valid.');
      }
      if (variant.id && ids.has(variant.id)) {
        throw new BadRequestException('ID varian tidak boleh duplikat.');
      }
      if (variant.id) ids.add(variant.id);
    }
  }

  private async updateVariants(itemId: string, variants: ItemVariantDto[]) {
    const existing = await this.prisma.client.orm.public.ItemVariant.where({
      itemId,
    }).all();
    const existingById = new Map(
      existing.map((variant) => [variant.id, variant]),
    );
    for (const variant of variants) {
      if (variant.id && !existingById.has(variant.id)) {
        throw new BadRequestException(
          'Varian tidak ditemukan pada produk ini.',
        );
      }
    }

    await this.prisma.client.transaction(async (tx) => {
      const submittedIds = new Set(
        variants.flatMap((variant) => (variant.id ? [variant.id] : [])),
      );
      for (const current of existing) {
        if (current.isActive && !submittedIds.has(current.id)) {
          await tx.orm.public.ItemVariant.where({
            id: current.id,
            itemId,
          }).update({ isActive: false });
        }
      }
      for (const variant of variants) {
        const values = {
          name: variant.name.trim(),
          price: variant.price,
          stock: variant.stock,
          isActive: true,
        };
        if (variant.id) {
          await tx.orm.public.ItemVariant.where({
            id: variant.id,
            itemId,
          }).update(values);
        } else {
          await tx.orm.public.ItemVariant.create({ itemId, ...values });
        }
      }
    });
  }

  private validateOwnership(ownerType: string, ownerId: string | undefined) {
    if (ownerType !== 'PETHUB' && ownerType !== 'MERCHANT') {
      throw new BadRequestException('Owner Type harus PETHUB atau MERCHANT');
    }
    if (ownerType === 'MERCHANT' && !ownerId?.trim()) {
      throw new BadRequestException(
        'ID akun toko (Owner ID) wajib diisi untuk item Toko',
      );
    }
  }
}
