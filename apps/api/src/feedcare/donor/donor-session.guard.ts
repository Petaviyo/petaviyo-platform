import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

import {
  DonorAuthService,
  feedCareSessionTokenFromCookie,
  type FeedCareIdentity,
} from './donor-auth.service.js';

export type FeedCareRequest = Request & { feedCareMember?: FeedCareIdentity };

@Injectable()
export class DonorSessionGuard implements CanActivate {
  constructor(private readonly authService: DonorAuthService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<FeedCareRequest>();
    const identity = await this.authService.getIdentity(
      feedCareSessionTokenFromCookie(request.headers.cookie),
    );
    if (!identity) {
      throw new UnauthorizedException('Silakan masuk ke akun FeedCare.');
    }

    request.feedCareMember = identity;
    return true;
  }
}
