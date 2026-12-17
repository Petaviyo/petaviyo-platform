import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';

import { isAllowedAdminOrigin } from './admin-origin.js';

@Injectable()
export class AdminOriginGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    if (!isAllowedAdminOrigin(request.headers.origin)) {
      throw new ForbiddenException('Origin permintaan tidak diizinkan.');
    }

    return true;
  }
}
