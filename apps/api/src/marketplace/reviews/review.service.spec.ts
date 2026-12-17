import { PrismaService } from '../../prisma/prisma.service.js';
import { DonorService } from '../../feedcare/donor/donor.service.js';
import { ItemService } from '../../catalog/item/item.service.js';
import { ProductReviewService } from './review.service.js';

describe('ProductReviewService', () => {
  const paidOrders = vi.fn();
  const orderItems = vi.fn();
  const productReviews = vi.fn();
  const orderWhere = vi.fn(() => ({ all: paidOrders }));
  const orderItemWhere = vi.fn(() => ({ all: orderItems }));
  const reviewWhere = vi.fn(() => ({ all: productReviews }));
  const createReview = vi.fn();
  const prismaClient = {
    orm: {
      public: {
        MarketplaceOrder: { where: orderWhere },
        MarketplaceOrderItem: { where: orderItemWhere },
        ProductReview: { where: reviewWhere, create: createReview },
      },
    },
  };
  const itemService = {
    findOne: vi.fn().mockResolvedValue({
      id: 'product-1',
      isActive: true,
      itemType: 'PRODUCT',
    }),
  };
  const service = new ProductReviewService(
    { client: prismaClient } as unknown as PrismaService,
    {} as DonorService,
    itemService as unknown as ItemService,
  );

  beforeEach(() => {
    vi.clearAllMocks();
    itemService.findOne.mockResolvedValue({
      id: 'product-1',
      isActive: true,
      itemType: 'PRODUCT',
    });
    paidOrders.mockResolvedValue([{ id: 'order-1' }]);
    orderItems.mockResolvedValue([{ id: 'line-1' }]);
    productReviews.mockResolvedValue([]);
    createReview.mockResolvedValue({ id: 'review-1' });
  });

  it('allows review only for a product in a paid order', async () => {
    paidOrders.mockResolvedValue([]);

    await expect(service.getEligibility('buyer-1', 'product-1')).resolves.toEqual(
      {
        hasPurchased: false,
        hasReviewed: false,
        canReview: false,
        purchasedVariants: [],
      },
    );
    expect(orderWhere).toHaveBeenCalledWith({
      donorId: 'buyer-1',
      status: 'PAID',
    });
  });

  it('allows one review after purchase and blocks a second review', async () => {
    await expect(service.getEligibility('buyer-1', 'product-1')).resolves.toEqual(
      {
        hasPurchased: true,
        hasReviewed: false,
        canReview: true,
        purchasedVariants: [{ variantId: null, variantName: null }],
      },
    );

    productReviews.mockResolvedValue([{ id: 'review-1' }]);
    await expect(service.getEligibility('buyer-1', 'product-1')).resolves.toEqual(
      {
        hasPurchased: true,
        hasReviewed: true,
        canReview: false,
        purchasedVariants: [{ variantId: null, variantName: null }],
      },
    );
  });

  it('stores the snapshot name of a purchased variant on its review', async () => {
    orderItems.mockResolvedValue([
      { id: 'line-1', variantId: 'variant-1', variantName: '500 gram' },
    ]);

    await service.create('buyer-1', 'product-1', 5, 'Bagus', 'variant-1');

    expect(createReview).toHaveBeenCalledWith({
      donorId: 'buyer-1',
      itemId: 'product-1',
      variantId: 'variant-1',
      variantName: '500 gram',
      rating: 5,
      comment: 'Bagus',
    });
  });

  it('rejects reviews for a variant that was not purchased', async () => {
    orderItems.mockResolvedValue([
      { id: 'line-1', variantId: 'variant-1', variantName: '500 gram' },
    ]);

    await expect(
      service.create('buyer-1', 'product-1', 5, 'Bagus', 'variant-2'),
    ).rejects.toThrow('Review hanya dapat diberikan untuk varian yang sudah dibeli.');
    expect(createReview).not.toHaveBeenCalled();
  });
});
