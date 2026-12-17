import { Injectable } from '@nestjs/common';

import type {
  ProductStats,
  ProductStatsProvider,
} from '../../catalog/item/product-stats.js';
import { PrismaService } from '../../prisma/prisma.service.js';

// Menghitung rating rata-rata, jumlah ulasan, dan jumlah terjual (hanya pesanan
// berstatus PAID) dari tabel marketplace, untuk ditampilkan di daftar produk catalog.
@Injectable()
export class MarketplaceProductStatsService implements ProductStatsProvider {
  constructor(private readonly prisma: PrismaService) {}

  async forItems(itemIds: string[]): Promise<Map<string, ProductStats>> {
    const stats = new Map<string, ProductStats>();
    if (itemIds.length === 0) return stats;

    const wanted = new Set(itemIds);
    const [reviews, orders, orderItems] = await Promise.all([
      this.prisma.client.orm.public.ProductReview.all(),
      this.prisma.client.orm.public.MarketplaceOrder.all(),
      this.prisma.client.orm.public.MarketplaceOrderItem.all(),
    ]);

    const paidOrderIds = new Set(
      orders.filter((order) => order.status === 'PAID').map((order) => order.id),
    );
    const salesByItem = new Map<string, number>();
    for (const orderItem of orderItems) {
      if (
        orderItem.itemId &&
        wanted.has(orderItem.itemId) &&
        paidOrderIds.has(orderItem.orderId)
      ) {
        salesByItem.set(
          orderItem.itemId,
          (salesByItem.get(orderItem.itemId) ?? 0) + orderItem.quantity,
        );
      }
    }

    const ratingsByItem = new Map<string, number[]>();
    for (const review of reviews) {
      if (!wanted.has(review.itemId)) continue;
      const ratings = ratingsByItem.get(review.itemId) ?? [];
      ratings.push(review.rating);
      ratingsByItem.set(review.itemId, ratings);
    }

    for (const itemId of wanted) {
      const ratings = ratingsByItem.get(itemId) ?? [];
      const reviewCount = ratings.length;
      stats.set(itemId, {
        averageRating:
          reviewCount === 0
            ? null
            : Math.round(
                (ratings.reduce((sum, rating) => sum + rating, 0) /
                  reviewCount) *
                  100,
              ) / 100,
        reviewCount,
        soldCount: salesByItem.get(itemId) ?? 0,
      });
    }
    return stats;
  }
}
