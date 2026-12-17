import { Module } from '@nestjs/common';

import { AdminAuthModule } from '../../admin-auth/admin-auth.module.js';
import { UploadsModule } from '../../common/uploads/uploads.module.js';
import { DonorModule } from '../donor/donor.module.js';
import { OrderModule } from '../order/order.module.js';
import { DistributionController } from './distribution.controller.js';
import { MemberDistributionController } from './member-distribution.controller.js';
import { DistributionService } from './distribution.service.js';

@Module({
  imports: [AdminAuthModule, DonorModule, OrderModule, UploadsModule],
  controllers: [DistributionController, MemberDistributionController],
  providers: [DistributionService],
})
export class DistributionModule {}
