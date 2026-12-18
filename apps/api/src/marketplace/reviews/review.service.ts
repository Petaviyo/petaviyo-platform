import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DonorService } from '../../feedcare/donor/donor.service.js';
import { ItemService } from '../../catalog/item/item.service.js';
import { isUniqueViolation } from '../../prisma/db-errors.js';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class ProductReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly donorService: DonorService,
    private readonly itemService: ItemService,
  ) {}

  async findForProduct(itemId: string) {
    await this.findActiveProduct(itemId);
    const reviews = await this.prisma.client.orm.public.ProductReview.where({
      itemId,
    }).all();
    const visible = await Promise.all(
      reviews.map(async (review) => {
        const donor = await this.donorService.findById(review.donorId);
        return {
          id: review.id,
          rating: review.rating,
          comment: review.comment,
          variantName: review.variantName,
          createdAt: review.createdAt,
          reviewerName: donor.name,
        };
      }),
    );
    const average =
      visible.length === 0
        ? null
        : visible.reduce((sum, review) => sum + review.rating, 0) /
          visible.length;
    return {
      averageRating: average === null ? null : Math.round(average * 100) / 100,
      reviewCount: visible.length,
      reviews: visible.sort(
        (left, right) =>
          Date.parse(right.createdAt) - Date.parse(left.createdAt),
      ),
    };
  }

  async getEligibility(donorId: string, itemId: string) {
    await this.findActiveProduct(itemId);
    const orders = await this.prisma.client.orm.public.MarketplaceOrder.where({
      donorId,
      status: 'PAID',
    }).all();
    const purchasedItems = await Promise.all(
      orders.map((order) =>
        this.prisma.client.orm.public.MarketplaceOrderItem.where({
          orderId: order.id,
          itemId,
        }).all(),
      ),
    );
    const purchasedVariants = [
      ...new Map(
        purchasedItems
          .flat()
          .map((line) => [
            line.variantId ?? 'BASE',
            {
              variantId: line.variantId ?? null,
              variantName: line.variantName ?? null,
            },
          ]),
      ).values(),
    ];
    const hasPurchased = purchasedVariants.length > 0;
    const reviews = await this.prisma.client.orm.public.ProductReview.where({
      donorId,
      itemId,
    }).all();
    const hasReviewed = reviews.length > 0;

    return {
      hasPurchased,
      hasReviewed,
      canReview: hasPurchased && !hasReviewed,
      purchasedVariants,
    };
  }

  async create(
    donorId: string,
    itemId: string,
    ratingValue: unknown,
    commentValue: unknown,
    variantIdValue?: unknown,
  ) {
    await this.findActiveProduct(itemId);
    if (
      typeof ratingValue !== 'number' ||
      !Number.isInteger(ratingValue) ||
      ratingValue < 1 ||
      ratingValue > 5
    ) {
      throw new BadRequestException('Rating harus berupa bilangan bulat 1-5.');
    }
    if (
      commentValue !== undefined &&
      commentValue !== null &&
      (typeof commentValue !== 'string' || commentValue.length > 1000)
    ) {
      throw new BadRequestException(
        'Review harus berupa teks maksimal 1000 karakter.',
      );
    }
    if (
      variantIdValue !== undefined &&
      variantIdValue !== null &&
      (typeof variantIdValue !== 'string' || !variantIdValue.trim())
    ) {
      throw new BadRequestException('Varian yang diulas tidak valid.');
    }

    const eligibility = await this.getEligibility(donorId, itemId);
    if (!eligibility.hasPurchased) {
      throw new ConflictException(
        'Review hanya dapat diberikan untuk produk yang sudah dibeli dan dibayar.',
      );
    }
    if (eligibility.hasReviewed) {
      throw new ConflictException('Anda sudah memberikan review untuk produk ini.');
    }
    const variantId =
      typeof variantIdValue === 'string' ? variantIdValue.trim() : null;
    const purchasedVariant = eligibility.purchasedVariants.find(
      (variant) => variant.variantId === variantId,
    );
    if (!purchasedVariant) {
      throw new ConflictException(
        'Review hanya dapat diberikan untuk varian yang sudah dibeli.',
      );
    }

    try {
      return await this.prisma.client.orm.public.ProductReview.create({
        donorId,
        itemId,
        variantId,
        variantName: purchasedVariant.variantName,
        rating: ratingValue,
        comment:
          typeof commentValue === 'string' ? commentValue.trim() || null : null,
      });
    } catch (error) {
      if (isUniqueViolation(error, 'donorId_itemId')) {
        throw new ConflictException(
          'Anda sudah memberikan review untuk produk ini.',
        );
      }
      throw error;
    }
  }

  private async findActiveProduct(itemId: string) {
    const item = await this.itemService.findOne(itemId);
    if (!item.isActive || item.itemType !== 'PRODUCT') {
      throw new NotFoundException(
        'Produk tidak ditemukan atau tidak tersedia.',
      );
    }
    return item;
  }
}
