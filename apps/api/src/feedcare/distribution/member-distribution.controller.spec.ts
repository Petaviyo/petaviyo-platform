import { Test, TestingModule } from '@nestjs/testing';

import { DonorAuthService } from '../donor/donor-auth.service.js';
import { DonorSessionGuard } from '../donor/donor-session.guard.js';
import { DistributionService } from './distribution.service.js';
import { MemberDistributionController } from './member-distribution.controller.js';

describe('MemberDistributionController', () => {
  let controller: MemberDistributionController;
  const listForDonor = vi.fn();

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MemberDistributionController],
      providers: [
        { provide: DistributionService, useValue: { listForDonor } },
        { provide: DonorAuthService, useValue: { getIdentity: vi.fn() } },
        { provide: DonorSessionGuard, useValue: { canActivate: () => true } },
      ],
    }).compile();

    controller = module.get<MemberDistributionController>(
      MemberDistributionController,
    );
  });

  it('returns distribution activity for the authenticated member', async () => {
    await controller.listMine({
      feedCareMember: {
        id: 'donor-1',
        name: 'Member',
        email: 'member@example.com',
        phone: '08123456789',
      },
    });

    expect(listForDonor).toHaveBeenCalledWith('donor-1');
  });
});
