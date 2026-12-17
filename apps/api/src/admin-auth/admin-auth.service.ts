import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';

import { isUniqueViolation } from '../prisma/db-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  ADMIN_PASSWORD_MIN_LENGTH,
  hashAdminPassword,
  isAdminPasswordValid,
  verifyAdminPassword,
} from './admin-password.js';
import type { AdminIdentity } from './admin-auth.types.js';

const SESSION_COOKIE_NAME = 'petaviyo_admin_session';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const PASSWORD_MAX_LENGTH = 256;
const PASSWORD_POLICY_MESSAGE =
  'Password harus minimal 8 karakter, memiliki minimal 1 angka dan 1 karakter khusus.';

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function sessionTokenFromCookieHeader(cookieHeader?: string) {
  if (!cookieHeader) return null;

  for (const part of cookieHeader.split(';')) {
    const [name, ...valueParts] = part.trim().split('=');
    if (name !== SESSION_COOKIE_NAME) continue;

    const value = valueParts.join('=');
    return value || null;
  }

  return null;
}

function toIdentity(user: {
  id: string;
  name: string;
  email: string;
  role: string;
}): AdminIdentity | null {
  if (user.role !== 'ADMIN' && user.role !== 'FEEDCARE_DISTRIBUTOR') {
    return null;
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

@Injectable()
export class AdminAuthService {
  constructor(private readonly prisma: PrismaService) {}

  async login(emailInput: unknown, passwordInput: unknown) {
    if (
      typeof emailInput !== 'string' ||
      typeof passwordInput !== 'string' ||
      passwordInput.length > 256
    ) {
      throw new UnauthorizedException('Email atau password tidak valid.');
    }

    const email = emailInput.trim().toLowerCase();
    const user = await this.prisma.client.orm.public.AdminUser.first({ email });

    if (
      !user ||
      !user.isActive ||
      !verifyAdminPassword(passwordInput, user.passwordHash)
    ) {
      throw new UnauthorizedException('Email atau password tidak valid.');
    }

    const identity = toIdentity(user);
    if (!identity) {
      throw new UnauthorizedException('Email atau password tidak valid.');
    }

    const token = randomBytes(32).toString('base64url');
    await this.prisma.client.orm.public.AdminSession.create({
      tokenHash: hashToken(token),
      userId: user.id,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
    });

    return { token, identity };
  }

  async getIdentity(token: string | null) {
    if (!token) return null;

    const session = await this.prisma.client.orm.public.AdminSession.first({
      tokenHash: hashToken(token),
    });
    if (!session || new Date(session.expiresAt).getTime() <= Date.now()) {
      return null;
    }

    const user = await this.prisma.client.orm.public.AdminUser.first({
      id: session.userId,
    });
    if (!user?.isActive) return null;

    return toIdentity(user);
  }

  async getUserIdentity(userId: string) {
    const user = await this.prisma.client.orm.public.AdminUser.first({
      id: userId,
    });
    if (!user?.isActive) return null;
    return toIdentity(user);
  }

  async logout(token: string | null) {
    if (!token) return;

    const session = await this.prisma.client.orm.public.AdminSession.first({
      tokenHash: hashToken(token),
    });
    if (session) {
      await this.prisma.client.orm.public.AdminSession.where({
        id: session.id,
      }).delete();
    }
  }

  async changePassword(
    userId: string,
    currentPasswordInput: unknown,
    newPasswordInput: unknown,
  ) {
    if (
      typeof currentPasswordInput !== 'string' ||
      typeof newPasswordInput !== 'string'
    ) {
      throw new BadRequestException('Data password tidak valid.');
    }
    if (
      newPasswordInput.length < ADMIN_PASSWORD_MIN_LENGTH ||
      newPasswordInput.length > PASSWORD_MAX_LENGTH ||
      !isAdminPasswordValid(newPasswordInput)
    ) {
      throw new BadRequestException(PASSWORD_POLICY_MESSAGE);
    }

    const user = await this.prisma.client.orm.public.AdminUser.first({
      id: userId,
    });
    if (!user?.isActive) {
      throw new UnauthorizedException('Akun admin tidak tersedia.');
    }
    if (!verifyAdminPassword(currentPasswordInput, user.passwordHash)) {
      throw new UnauthorizedException('Password lama tidak sesuai.');
    }
    if (currentPasswordInput === newPasswordInput) {
      throw new BadRequestException(
        'Password baru harus berbeda dari password lama.',
      );
    }

    const updated = await this.prisma.client.orm.public.AdminUser.where({
      id: userId,
    }).update({
      passwordHash: hashAdminPassword(newPasswordInput),
    });
    if (!updated) {
      throw new ConflictException('Password gagal diperbarui.');
    }

    await this.prisma.client.orm.public.AdminSession.where({
      userId,
    }).deleteAll();
    return { ok: true };
  }

  async createUser(input: {
    name: unknown;
    email: unknown;
    password: unknown;
    role: unknown;
  }) {
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    const email =
      typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const password = typeof input.password === 'string' ? input.password : '';

    if (!name || name.length > 100) {
      throw new BadRequestException(
        'Nama wajib diisi (maksimal 100 karakter).',
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      throw new BadRequestException(
        'Email harus menggunakan format yang valid.',
      );
    }
    if (
      password.length > PASSWORD_MAX_LENGTH ||
      !isAdminPasswordValid(password)
    ) {
      throw new BadRequestException(PASSWORD_POLICY_MESSAGE);
    }
    if (input.role !== 'ADMIN' && input.role !== 'FEEDCARE_DISTRIBUTOR') {
      throw new BadRequestException('Role admin tidak valid.');
    }

    try {
      const user = await this.prisma.client.orm.public.AdminUser.create({
        name,
        email,
        passwordHash: hashAdminPassword(password),
        role: input.role,
        isActive: true,
      });

      return this.toPublicUser(user);
    } catch (error) {
      if (isUniqueViolation(error, 'email')) {
        throw new ConflictException('Email sudah digunakan.');
      }
      throw error;
    }
  }

  async listUsers() {
    const users = await this.prisma.client.orm.public.AdminUser.all();
    return users.map((user) => this.toPublicUser(user));
  }

  async setUserActive(id: string, isActive: unknown, actorId: string) {
    if (typeof isActive !== 'boolean') {
      throw new BadRequestException('isActive harus berupa true atau false.');
    }
    if (id === actorId && !isActive) {
      throw new ConflictException(
        'Akun yang sedang digunakan tidak dapat dinonaktifkan.',
      );
    }

    const user = await this.prisma.client.orm.public.AdminUser.first({ id });
    if (!user) {
      throw new NotFoundException('Akun admin tidak ditemukan.');
    }

    if (user.role === 'ADMIN' && user.isActive && !isActive) {
      const activeAdmins = (
        await this.prisma.client.orm.public.AdminUser.where({
          role: 'ADMIN',
          isActive: true,
        }).all()
      ).length;
      if (activeAdmins <= 1) {
        throw new ConflictException(
          'Minimal satu akun Admin harus tetap aktif.',
        );
      }
    }

    const updated = await this.prisma.client.orm.public.AdminUser.where({
      id,
    }).update({ isActive });
    if (!updated) {
      throw new ConflictException('Status akun admin gagal diperbarui.');
    }

    return this.toPublicUser(updated);
  }

  private toPublicUser(user: {
    id: string;
    name: string;
    email: string;
    role: string;
    isActive: boolean;
    createdAt: string;
  }) {
    const identity = toIdentity(user);
    if (!identity) {
      throw new ConflictException('Role akun admin tidak valid.');
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: identity.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
    };
  }
}
