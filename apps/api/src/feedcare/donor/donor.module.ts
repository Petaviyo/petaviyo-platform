import { Module } from '@nestjs/common';

import { AdminOriginGuard } from '../../admin-auth/admin-origin.guard.js';
import { DonorAuthController } from './donor-auth.controller.js';
import { DonorAuthService } from './donor-auth.service.js';
import { DonorSessionGuard } from './donor-session.guard.js';
import { DonorService } from './donor.service.js';

@Module({
  controllers: [DonorAuthController],
  providers: [
    DonorService,
    DonorAuthService,
    DonorSessionGuard,
    AdminOriginGuard,
  ],
  // Modul lain (misalnya Order) hanya boleh memakai Donor lewat service ini,
  // bukan dengan membaca tabel donor secara langsung.
  exports: [DonorService, DonorAuthService, DonorSessionGuard],
})
export class DonorModule {}
