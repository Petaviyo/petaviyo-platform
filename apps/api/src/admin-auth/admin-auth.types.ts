import type { Request } from 'express';

export type AdminRole = 'ADMIN' | 'FEEDCARE_DISTRIBUTOR';

export type AdminIdentity = {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
};

export type AuthenticatedRequest = Request & {
  adminUser?: AdminIdentity;
};
