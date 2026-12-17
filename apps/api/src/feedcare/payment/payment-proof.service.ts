import { BadRequestException, Injectable } from '@nestjs/common';

import { AppLoggerService } from '../../common/logging/app-logger.service.js';
import {
  ImageStorageService,
  type UploadedImage,
} from '../../common/uploads/image-storage.service.js';
import { PaymentService } from './payment.service.js';

@Injectable()
export class PaymentProofService {
  constructor(
    private readonly imageStorage: ImageStorageService,
    private readonly paymentService: PaymentService,
    private readonly appLogger: AppLoggerService,
  ) {}

  async submitProof(orderId: string, file?: UploadedImage) {
    if (!file) {
      throw new BadRequestException(
        'Pilih bukti pembayaran JPG, PNG, atau WebP dengan ukuran maksimal 2 MB.',
      );
    }

    const stored = await this.imageStorage.save(file, 'payment-proofs');

    try {
      return await this.paymentService.submitProof(
        orderId,
        stored.url,
      );
    } catch (error) {
      try {
        await this.imageStorage.remove(stored.path);
      } catch (cleanupError) {
        this.appLogger.error(
          'PaymentProofService',
          'PAYMENT_PROOF_CLEANUP_FAILED',
          cleanupError,
          { orderId, proofUrl: stored.url },
        );
      }

      throw error;
    }
  }
}
