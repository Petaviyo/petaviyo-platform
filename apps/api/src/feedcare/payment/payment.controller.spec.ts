import { Test, TestingModule } from '@nestjs/testing';
import { PaymentController } from './payment.controller.js';
import { PaymentProofService } from './payment-proof.service.js';
import { PaymentService } from './payment.service.js';
import { AdminSessionGuard } from '../../admin-auth/admin-session.guard.js';

describe('PaymentController', () => {
  let controller: PaymentController;

  beforeEach(async () => {
    const moduleBuilder = Test.createTestingModule({
      controllers: [PaymentController],
      providers: [
        {
          provide: PaymentService,
          useValue: {
            findByOrder: vi.fn(),
            submitProof: vi.fn(),
            reject: vi.fn(),
          },
        },
        {
          provide: PaymentProofService,
          useValue: {
            submitProof: vi.fn(),
          },
        },
      ],
    });
    moduleBuilder
      .overrideGuard(AdminSessionGuard)
      .useValue({ canActivate: vi.fn().mockReturnValue(true) });
    const module: TestingModule = await moduleBuilder.compile();

    controller = module.get<PaymentController>(PaymentController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
