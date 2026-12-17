import { UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';

import {
  DonorAuthService,
  type FeedCareIdentity,
} from './donor-auth.service.js';
import {
  DonorSessionGuard,
  type FeedCareRequest,
} from './donor-session.guard.js';

describe('DonorSessionGuard', () => {
  let guard: DonorSessionGuard;
  const getIdentity = vi.fn();

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DonorSessionGuard,
        { provide: DonorAuthService, useValue: { getIdentity } },
      ],
    }).compile();
    guard = module.get<DonorSessionGuard>(DonorSessionGuard);
  });

  function contextFor(request: Pick<FeedCareRequest, 'headers'>) {
    return {
      switchToHttp: () => ({ getRequest: () => request }),
    } as ExecutionContext;
  }

  it('rejects requests without an active member session', async () => {
    getIdentity.mockResolvedValue(null);
    const request = { headers: { cookie: undefined } };

    await expect(guard.canActivate(contextFor(request))).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('attaches the member identity resolved from the session cookie', async () => {
    const identity: FeedCareIdentity = {
      id: 'donor-1',
      name: 'Member',
      email: 'member@example.com',
      phone: '08123456789',
    };
    const request = { headers: { cookie: 'petaviyo_feedcare_session=opaque' } };
    getIdentity.mockResolvedValue(identity);

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(getIdentity).toHaveBeenCalledWith('opaque');
    expect(request).toHaveProperty('feedCareMember', identity);
  });
});
