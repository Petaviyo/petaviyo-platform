import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';

import { AppLoggerService } from '../../common/logging/app-logger.service.js';
import { ImageStorageService } from '../../common/uploads/image-storage.service.js';
import { PaymentService } from './payment.service.js';
import { PaymentProofService } from './payment-proof.service.js';

describe('PaymentProofService', () => {
  let service: PaymentProofService;
  const imageStorage = {
    save: vi.fn(),
    remove: vi.fn(),
  };
  const paymentService = {
    submitProof: vi.fn(),
  };
  const appLogger = {
    error: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    imageStorage.save.mockResolvedValue({
      path: 'uploads/payment-proofs/proof.png',
      url: '/uploads/payment-proofs/proof.png',
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentProofService,
        { provide: ImageStorageService, useValue: imageStorage },
        { provide: PaymentService, useValue: paymentService },
        { provide: AppLoggerService, useValue: appLogger },
      ],
    }).compile();

    service = module.get<PaymentProofService>(PaymentProofService);
  });

  it('stores the proof and submits its URL for verification', async () => {
    const file = {
      buffer: Buffer.from('proof'),
      mimetype: 'image/png',
      size: 5,
    };
    paymentService.submitProof.mockResolvedValue({ status: 'VERIFYING' });

    await expect(service.submitProof('order-1', file)).resolves.toEqual({
      status: 'VERIFYING',
    });

    expect(imageStorage.save).toHaveBeenCalledWith(file, 'payment-proofs');
    expect(paymentService.submitProof).toHaveBeenCalledWith(
      'order-1',
      '/uploads/payment-proofs/proof.png',
    );
    expect(imageStorage.remove).not.toHaveBeenCalled();
  });

  it('removes the uploaded file when the payment submission is rejected', async () => {
    const file = {
      buffer: Buffer.from('proof'),
      mimetype: 'image/png',
      size: 5,
    };
    const failure = new BadRequestException('Payment expired');
    paymentService.submitProof.mockRejectedValue(failure);

    await expect(service.submitProof('order-1', file)).rejects.toBe(failure);

    expect(imageStorage.remove).toHaveBeenCalledWith(
      'uploads/payment-proofs/proof.png',
    );
  });

  it('requires an uploaded file', async () => {
    await expect(
      service.submitProof('order-1', undefined),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(imageStorage.save).not.toHaveBeenCalled();
  });
});
