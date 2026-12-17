import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';

import type { FeedCareRequest } from '../../feedcare/donor/donor-session.guard.js';
import { DonorSessionGuard } from '../../feedcare/donor/donor-session.guard.js';
import {
  MarketplaceAddressService,
  type CreateMarketplaceAddress,
} from './address.service.js';

@Controller('marketplace/addresses')
@UseGuards(DonorSessionGuard)
export class MarketplaceAddressController {
  constructor(private readonly addressService: MarketplaceAddressService) {}

  @Get()
  findMine(@Req() request: Pick<FeedCareRequest, 'feedCareMember'>) {
    return this.addressService.findForDonor(this.requireMember(request).id);
  }

  @Post()
  create(
    @Body() data: CreateMarketplaceAddress,
    @Req() request: Pick<FeedCareRequest, 'feedCareMember'>,
  ) {
    return this.addressService.create(this.requireMember(request).id, data);
  }

  private requireMember(request: Pick<FeedCareRequest, 'feedCareMember'>) {
    if (!request.feedCareMember) {
      throw new UnauthorizedException('Silakan masuk ke akun member.');
    }
    return request.feedCareMember;
  }
}
