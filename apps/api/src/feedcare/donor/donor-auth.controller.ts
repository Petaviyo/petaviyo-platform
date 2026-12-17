import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';

import { AdminOriginGuard } from '../../admin-auth/admin-origin.guard.js';
import {
  DonorAuthService,
  feedCareSessionTokenFromCookie,
} from './donor-auth.service.js';

const COOKIE_NAME = 'petaviyo_feedcare_session';
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;

function cookieOptions(maxAge: number) {
  const parts = [
    `${COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  const domain =
    process.env.SESSION_COOKIE_DOMAIN ?? process.env.ADMIN_COOKIE_DOMAIN;
  if (domain) parts.push(`Domain=${domain}`);
  if (process.env.NODE_ENV === 'production') parts.push('Secure');
  return parts;
}

@Controller('feedcare/auth')
export class DonorAuthController {
  constructor(private readonly authService: DonorAuthService) {}

  @Post('register')
  @UseGuards(AdminOriginGuard)
  async register(
    @Body() data: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.register(data);
    const cookie = cookieOptions(SESSION_TTL_SECONDS);
    cookie[0] = `${COOKIE_NAME}=${result.token}`;
    response.setHeader('Set-Cookie', cookie.join('; '));
    return result.identity;
  }

  @Post('login')
  @UseGuards(AdminOriginGuard)
  async login(
    @Body() data: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    const credentials =
      data && typeof data === 'object' && !Array.isArray(data)
        ? (data as Record<string, unknown>)
        : {};
    const result = await this.authService.login(
      credentials.email,
      credentials.password,
    );
    const cookie = cookieOptions(SESSION_TTL_SECONDS);
    cookie[0] = `${COOKIE_NAME}=${result.token}`;
    response.setHeader('Set-Cookie', cookie.join('; '));
    return result.identity;
  }

  @Get('me')
  async me(@Req() request: Request) {
    const identity = await this.authService.getIdentity(
      feedCareSessionTokenFromCookie(request.headers.cookie),
    );
    if (!identity) {
      throw new UnauthorizedException('Sesi akun Petaviyo tidak valid atau kedaluwarsa.');
    }
    return identity;
  }

  @Post('logout')
  @UseGuards(AdminOriginGuard)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.authService.logout(
      feedCareSessionTokenFromCookie(request.headers.cookie),
    );
    const cookie = cookieOptions(0);
    cookie[0] = `${COOKIE_NAME}=`;
    response.setHeader('Set-Cookie', cookie.join('; '));
    return { ok: true };
  }
}
