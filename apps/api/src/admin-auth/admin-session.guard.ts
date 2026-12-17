import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { isAllowedAdminOrigin } from './admin-origin.js';
import { Reflector } from '@nestjs/core';

import {
  AdminAuthService,
  sessionTokenFromCookieHeader,
} from './admin-auth.service.js';
import { ADMIN_ROLES_KEY } from './require-admin-roles.decorator.js';
import type { AdminRole, AuthenticatedRequest } from './admin-auth.types.js';

@Injectable()
export class AdminSessionGuard implements CanActivate {
  constructor(
    private readonly authService: AdminAuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(request.method.toUpperCase()) &&
      !isAllowedAdminOrigin(request.headers.origin)
    ) {
      throw new ForbiddenException('Origin permintaan tidak diizinkan.');
    }

    const token = sessionTokenFromCookieHeader(request.headers.cookie);
    const identity = await this.authService.getIdentity(token);

    if (!identity) {
      throw new UnauthorizedException('Login admin diperlukan.');
    }

    request.adminUser = identity;

    const allowedRoles = this.reflector.getAllAndOverride<AdminRole[]>(
      ADMIN_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (allowedRoles && !allowedRoles.includes(identity.role)) {
      throw new ForbiddenException('Akun tidak memiliki akses ke fitur ini.');
    }

    return true;
  }
}
