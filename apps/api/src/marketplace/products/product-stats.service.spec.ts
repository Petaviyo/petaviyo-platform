import { PrismaService } from '../../prisma/prisma.service.js';
import { MarketplaceProductStatsService } from './product-stats.service.js';

describe('MarketplaceProductStatsService', () => {
  const clientMock = {
    orm: {
      public: {
        ProductReview: { all: vi.fn() },
        MarketplaceOrder: { all: vi.fn() },
        MarketplaceOrderItem: { all: vi.fn() },
      },
    },
  };
  const service = new MarketplaceProductStatsService({
    client: clientMock,
  } as unknown as PrismaService);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('includes average rating and paid sales totals', async () => {
    clientMock.orm.public.ProductReview.all.mockResolvedValue([
      { itemId: 'item-1', rating: 5 },
      { itemId: 'item-1', rating: 4 },
      { itemId: 'other-item', rating: 1 },
    ]);
    clientMock.orm.public.MarketplaceOrder.all.mockResolvedValue([
      { id: 'paid-order', status: 'PAID' },
      { id: 'pending-order', status: 'PENDING_PAYMENT' },
    ]);
    clientMock.orm.public.MarketplaceOrderItem.all.mockResolvedValue([
      { itemId: 'item-1', orderId: 'paid-order', quantity: 3 },
      { itemId: 'item-1', orderId: 'pending-order', quantity: 8 },
      { itemId: 'other-item', orderId: 'paid-order', quantity: 5 },
    ]);

    const stats = await service.forItems(['item-1', 'no-activity']);

    expect(stats.get('item-1')).toEqual({
      averageRating: 4.5,
      reviewCount: 2,
      soldCount: 3,
    });
    expect(stats.get('no-activity')).toEqual({
      averageRating: null,
      reviewCount: 0,
      soldCount: 0,
    });
    expect(stats.has('other-item')).toBe(false);
  });

  it('skips the database when there are no items', async () => {
    await expect(service.forItems([])).resolves.toEqual(new Map());
    expect(clientMock.orm.public.ProductReview.all).not.toHaveBeenCalled();
  });
});
