import { Module } from '@nestjs/common';

import { AdminAuthModule } from '../../admin-auth/admin-auth.module.js';
import { UploadsModule } from '../../common/uploads/uploads.module.js';
import { PaymentController } from './payment.controller.js';
import { PaymentProofService } from './payment-proof.service.js';
import { PaymentService } from './payment.service.js';

// Payment adalah modul "daun": ia hanya mengurus tabel payment miliknya sendiri
// dan tidak tahu apa pun tentang Order. Order yang bergantung pada Payment.
@Module({
  imports: [AdminAuthModule, UploadsModule],
  controllers: [PaymentController],
  providers: [PaymentService, PaymentProofService],
  exports: [PaymentService],
})
export class PaymentModule {}
