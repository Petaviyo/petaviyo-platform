import {
  Controller,
  Get,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';

import type { FeedCareRequest } from '../donor/donor-session.guard.js';
import { DonorSessionGuard } from '../donor/donor-session.guard.js';
import { DistributionService } from './distribution.service.js';

@Controller('feedcare/distributions')
export class MemberDistributionController {
  constructor(private readonly distributionService: DistributionService) {}

  @Get('mine')
  @UseGuards(DonorSessionGuard)
  listMine(
    @Req() request: Pick<FeedCareRequest, 'feedCareMember'>,
  ) {
    if (!request.feedCareMember) {
      throw new UnauthorizedException('Silakan masuk ke akun FeedCare.');
    }

    return this.distributionService.listForDonor(request.feedCareMember.id);
  }
}
