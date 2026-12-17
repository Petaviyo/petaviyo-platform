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

import {
  AdminAuthService,
  sessionTokenFromCookieHeader,
} from './admin-auth.service.js';
import { AdminOriginGuard } from './admin-origin.guard.js';
import { AdminSessionGuard } from './admin-session.guard.js';
import type { AuthenticatedRequest } from './admin-auth.types.js';

const COOKIE_NAME = 'petaviyo_admin_session';
const SESSION_TTL_SECONDS = 8 * 60 * 60;

function cookieOptions(maxAge: number) {
  const parts = [
    `${COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];

  if (process.env.NODE_ENV === 'production') parts.push('Secure');
  if (process.env.ADMIN_COOKIE_DOMAIN) {
    parts.push(`Domain=${process.env.ADMIN_COOKIE_DOMAIN}`);
  }

  return parts;
}

@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly authService: AdminAuthService) {}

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
      sessionTokenFromCookieHeader(request.headers.cookie),
    );
    if (!identity) {
      throw new UnauthorizedException(
        'Sesi admin tidak valid atau kedaluwarsa.',
      );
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
      sessionTokenFromCookieHeader(request.headers.cookie),
    );
    const cookie = cookieOptions(0);
    cookie[0] = `${COOKIE_NAME}=`;
    response.setHeader('Set-Cookie', cookie.join('; '));
    return { ok: true };
  }

  @Post('password')
  @UseGuards(AdminSessionGuard)
  changePassword(
    @Req() request: AuthenticatedRequest,
    @Body()
    data: {
      currentPassword?: unknown;
      newPassword?: unknown;
    },
  ) {
    return this.authService.changePassword(
      request.adminUser!.id,
      data.currentPassword,
      data.newPassword,
    );
  }
}
