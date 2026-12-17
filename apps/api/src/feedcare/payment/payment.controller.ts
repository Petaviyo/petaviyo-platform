import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

import { AdminSessionGuard } from '../../admin-auth/admin-session.guard.js';
import { RequireAdminRoles } from '../../admin-auth/require-admin-roles.decorator.js';
import {
  MAX_UPLOAD_IMAGE_SIZE,
  type UploadedImage,
} from '../../common/uploads/image-storage.service.js';
import { PaymentProofService } from './payment-proof.service.js';
import { PaymentService } from './payment.service.js';

// Route yang menyentuh Order (POST order/:orderId dan PATCH order/:orderId/verify)
// dilayani oleh OrderPaymentController di modul Order. URL-nya tetap sama.
@Controller('feedcare/payments')
export class PaymentController {
  constructor(
    private readonly paymentService: PaymentService,
    private readonly paymentProofService: PaymentProofService,
  ) {}

  @Get('order/:orderId')
  findByOrder(@Param('orderId') orderId: string) {
    return this.paymentService.findByOrder(orderId);
  }

  @Post('order/:orderId/proof')
  @UseInterceptors(
    FileInterceptor('proof', {
      limits: { fileSize: MAX_UPLOAD_IMAGE_SIZE },
      fileFilter: (_request, file, callback) => {
        if (
          !['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)
        ) {
          callback(
            new BadRequestException(
              'Format bukti pembayaran harus JPG, PNG, atau WebP.',
            ),
            false,
          );
          return;
        }
        callback(null, true);
      },
    }),
  )
  uploadProof(
    @Param('orderId') orderId: string,
    @UploadedFile() file?: UploadedImage,
  ) {
    return this.paymentProofService.submitProof(orderId, file);
  }

  @Patch('order/:orderId/proof')
  submitProof(
    @Param('orderId') orderId: string,
    @Body()
    data: {
      paidAmount?: number;
      proofUrl: string;
    },
  ) {
    return this.paymentService.submitProof(
      orderId,
      data.proofUrl,
      data.paidAmount,
    );
  }

  @Patch('order/:orderId/reject')
  @UseGuards(AdminSessionGuard)
  @RequireAdminRoles('ADMIN')
  reject(
    @Param('orderId') orderId: string,
    @Body()
    data: {
      rejectionReason: string;
    },
  ) {
    return this.paymentService.reject(orderId, data.rejectionReason);
  }
}
