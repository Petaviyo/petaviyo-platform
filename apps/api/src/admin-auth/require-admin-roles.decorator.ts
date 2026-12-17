import { SetMetadata } from '@nestjs/common';

import type { AdminRole } from './admin-auth.types.js';

export const ADMIN_ROLES_KEY = 'adminRoles';

export const RequireAdminRoles = (...roles: AdminRole[]) =>
  SetMetadata(ADMIN_ROLES_KEY, roles);
