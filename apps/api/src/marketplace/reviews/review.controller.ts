import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';

import type { FeedCareRequest } from '../../feedcare/donor/donor-session.guard.js';
import { DonorSessionGuard } from '../../feedcare/donor/donor-session.guard.js';
import { ItemService } from '../../catalog/item/item.service.js';
import { ProductReviewService } from './review.service.js';

@Controller('marketplace')
export class MarketplaceProductController {
  constructor(
    private readonly itemService: ItemService,
    private readonly reviewService: ProductReviewService,
  ) {}

  @Get('categories')
  findCategories() {
    return this.itemService.findMarketplaceCategories();
  }

  @Get('products/:itemId')
  async findProduct(@Param('itemId') itemId: string) {
    const item = await this.itemService.findMarketplaceProduct(itemId);
    if (!item.isActive || item.itemType !== 'PRODUCT') {
      return this.itemService.findPurchasableProduct(itemId);
    }
    const reviewSummary = await this.reviewService.findForProduct(itemId);
    return {
      ...item,
      store: {
        type: item.ownerType,
        id: item.ownerId,
        name: item.ownerType === 'PETHUB' ? 'Petaviyo' : `Toko ${item.ownerId}`,
      },
      ...reviewSummary,
    };
  }

  @Get('products/:itemId/reviews')
  findReviews(@Param('itemId') itemId: string) {
    return this.reviewService.findForProduct(itemId);
  }

  @UseGuards(DonorSessionGuard)
  @Get('products/:itemId/review-eligibility')
  getReviewEligibility(
    @Param('itemId') itemId: string,
    @Req() request: Pick<FeedCareRequest, 'feedCareMember'>,
  ) {
    if (!request.feedCareMember) {
      throw new UnauthorizedException('Silakan masuk ke akun member.');
    }
    return this.reviewService.getEligibility(
      request.feedCareMember.id,
      itemId,
    );
  }

  @UseGuards(DonorSessionGuard)
  @Post('products/:itemId/reviews')
  createReview(
    @Param('itemId') itemId: string,
    @Body() body: {
      rating?: unknown;
      comment?: unknown;
      variantId?: unknown;
    },
    @Req() request: Pick<FeedCareRequest, 'feedCareMember'>,
  ) {
    if (!request.feedCareMember) {
      throw new UnauthorizedException('Silakan masuk ke akun member.');
    }
    return this.reviewService.create(
      request.feedCareMember.id,
      itemId,
      body.rating,
      body.comment,
      body.variantId,
    );
  }
}
