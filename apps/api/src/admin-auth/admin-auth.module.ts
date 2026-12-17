import { Module } from '@nestjs/common';

import { AdminAuthController } from './admin-auth.controller.js';
import { AdminAuthService } from './admin-auth.service.js';
import { AdminOriginGuard } from './admin-origin.guard.js';
import { AdminSessionGuard } from './admin-session.guard.js';
import { AdminUsersController } from './admin-users.controller.js';

@Module({
  controllers: [AdminAuthController, AdminUsersController],
  providers: [AdminAuthService, AdminOriginGuard, AdminSessionGuard],
  exports: [AdminAuthService, AdminSessionGuard],
})
export class AdminAuthModule {}
