import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { Reflector } from '@nestjs/core';

import type { AdminAuthService } from './admin-auth.service.js';
import { AdminSessionGuard } from './admin-session.guard.js';

const distributorIdentity = {
  id: 'distributor-1',
  name: 'Penyalur Petaviyo',
  email: 'penyalur@example.test',
  role: 'FEEDCARE_DISTRIBUTOR' as const,
};

function createGuard(allowedRoles: string[]) {
  const request = {
    method: 'PATCH',
    headers: {
      cookie: 'petaviyo_admin_session=session-token',
      origin: 'http://localhost:3000',
    },
  };
  const authService = {
    getIdentity: vi.fn().mockResolvedValue(distributorIdentity),
  } as unknown as AdminAuthService;
  const reflector = {
    getAllAndOverride: vi.fn().mockReturnValue(allowedRoles),
  } as unknown as Reflector;
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;

  return {
    guard: new AdminSessionGuard(authService, reflector),
    context,
    request,
  };
}

describe('AdminSessionGuard', () => {
  it('allows a distributor only when the route permits the distributor role', async () => {
    const { guard, context, request } = createGuard([
      'ADMIN',
      'FEEDCARE_DISTRIBUTOR',
    ]);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.adminUser).toEqual(distributorIdentity);
  });

  it('denies a distributor access to Admin-only routes', async () => {
    const { guard, context } = createGuard(['ADMIN']);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('rejects state-changing requests from an untrusted origin', async () => {
    const { guard, context, request } = createGuard([
      'ADMIN',
      'FEEDCARE_DISTRIBUTOR',
    ]);
    request.headers.origin = 'https://untrusted.example';

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
