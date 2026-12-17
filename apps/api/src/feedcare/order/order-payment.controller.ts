import { Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';

import { AdminSessionGuard } from '../../admin-auth/admin-session.guard.js';
import { RequireAdminRoles } from '../../admin-auth/require-admin-roles.decorator.js';
import { OrderService } from './order.service.js';

// Route di bawah /feedcare/payments yang membutuhkan data Order. Letaknya di
// modul Order (bukan Payment) supaya Payment tidak perlu mengenal Order.
// URL untuk klien tidak berubah.
@Controller('feedcare/payments')
export class OrderPaymentController {
  constructor(private readonly orderService: OrderService) {}

  @Get('verification-queue')
  @UseGuards(AdminSessionGuard)
  @RequireAdminRoles('ADMIN')
  findPaymentsForVerification() {
    return this.orderService.findPaymentsForVerification();
  }

  @Post('order/:orderId')
  ensurePayment(@Param('orderId') orderId: string) {
    return this.orderService.ensurePayment(orderId);
  }

  @Patch('order/:orderId/verify')
  @UseGuards(AdminSessionGuard)
  @RequireAdminRoles('ADMIN')
  verify(@Param('orderId') orderId: string) {
    return this.orderService.verifyPayment(orderId);
  }
}
