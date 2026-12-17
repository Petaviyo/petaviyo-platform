import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';

import type { FeedCareRequest } from '../../feedcare/donor/donor-session.guard.js';
import { DonorSessionGuard } from '../../feedcare/donor/donor-session.guard.js';
import { CartService } from './cart.service.js';

@Controller('cart')
@UseGuards(DonorSessionGuard)
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get(':donorId')
  getCart(
    @Param('donorId') donorId: string,
    @Req() request: Pick<FeedCareRequest, 'feedCareMember'>,
  ) {
    this.assertOwner(donorId, request);
    return this.cartService.getCart(donorId);
  }

  @Post(':donorId/items')
  addItem(
    @Param('donorId') donorId: string,
    @Body()
    body: { itemId?: unknown; quantity?: unknown; variantId?: unknown },
    @Req() request: Pick<FeedCareRequest, 'feedCareMember'>,
  ) {
    this.assertOwner(donorId, request);
    return this.cartService.addItem(
      donorId,
      body.itemId,
      body.quantity ?? 1,
      body.variantId,
    );
  }

  @Patch(':donorId/items/:cartItemId')
  updateItem(
    @Param('donorId') donorId: string,
    @Param('cartItemId') cartItemId: string,
    @Body() body: { quantity?: unknown; isSelected?: unknown },
    @Req() request: Pick<FeedCareRequest, 'feedCareMember'>,
  ) {
    this.assertOwner(donorId, request);
    return this.cartService.updateItem(donorId, cartItemId, body);
  }

  @Patch(':donorId/selection')
  updateSelection(
    @Param('donorId') donorId: string,
    @Body('selected') selected: unknown,
    @Req() request: Pick<FeedCareRequest, 'feedCareMember'>,
  ) {
    this.assertOwner(donorId, request);
    return this.cartService.updateSelection(donorId, selected);
  }

  @Delete(':donorId/items/:cartItemId')
  removeItem(
    @Param('donorId') donorId: string,
    @Param('cartItemId') cartItemId: string,
    @Req() request: Pick<FeedCareRequest, 'feedCareMember'>,
  ) {
    this.assertOwner(donorId, request);
    return this.cartService.removeItem(donorId, cartItemId);
  }

  private assertOwner(
    donorId: string,
    request: Pick<FeedCareRequest, 'feedCareMember'>,
  ) {
    if (!request.feedCareMember) {
      throw new UnauthorizedException('Silakan masuk ke akun Petaviyo.');
    }
    if (request.feedCareMember.id !== donorId) {
      throw new UnauthorizedException(
        'Keranjang hanya dapat diakses oleh pemilik akun.',
      );
    }
  }
}
