import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';

import { AdminSessionGuard } from '../../admin-auth/admin-session.guard.js';
import { RequireAdminRoles } from '../../admin-auth/require-admin-roles.decorator.js';
import { MarketplaceOrderService } from './order.service.js';

@Controller('marketplace/admin/payments')
@UseGuards(AdminSessionGuard)
@RequireAdminRoles('ADMIN')
export class MarketplacePaymentAdminController {
  constructor(private readonly orderService: MarketplaceOrderService) {}

  @Get('verification-queue')
  findVerificationQueue() {
    return this.orderService.findVerificationQueue();
  }

  @Patch('order/:orderId/verify')
  verify(@Param('orderId') orderId: string) {
    return this.orderService.verifyPayment(orderId);
  }

  @Patch('order/:orderId/reject')
  reject(
    @Param('orderId') orderId: string,
    @Body('rejectionReason') reason: unknown,
  ) {
    return this.orderService.rejectPayment(orderId, reason);
  }
}
