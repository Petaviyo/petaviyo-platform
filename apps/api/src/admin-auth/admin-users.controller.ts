import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { AdminAuthService } from './admin-auth.service.js';
import type { AuthenticatedRequest } from './admin-auth.types.js';
import { AdminSessionGuard } from './admin-session.guard.js';
import { RequireAdminRoles } from './require-admin-roles.decorator.js';

@Controller('admin/users')
@UseGuards(AdminSessionGuard)
@RequireAdminRoles('ADMIN')
export class AdminUsersController {
  constructor(private readonly authService: AdminAuthService) {}

  @Get()
  list() {
    return this.authService.listUsers();
  }

  @Post()
  create(@Body() data: unknown) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new BadRequestException('Data akun admin tidak valid.');
    }

    const input = data as Record<string, unknown>;
    return this.authService.createUser({
      name: input.name,
      email: input.email,
      password: input.password,
      role: input.role,
    });
  }

  @Patch(':id/status')
  setStatus(
    @Param('id') id: string,
    @Body('isActive') isActive: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.authService.setUserActive(id, isActive, request.adminUser!.id);
  }
}
