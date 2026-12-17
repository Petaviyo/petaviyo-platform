import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';

import {
  hashPassword,
  isPasswordValid,
  verifyPassword,
} from '../../common/auth/password.js';
import { PrismaService } from '../../prisma/prisma.service.js';

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const PASSWORD_MAX_LENGTH = 256;

export type FeedCareIdentity = {
  id: string;
  name: string;
  email: string;
  phone: string;
};

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function feedCareSessionTokenFromCookie(cookieHeader?: string) {
  if (!cookieHeader) return null;

  for (const part of cookieHeader.split(';')) {
    const [name, ...valueParts] = part.trim().split('=');
    if (name === 'petaviyo_feedcare_session') {
      return valueParts.join('=') || null;
    }
  }

  return null;
}

@Injectable()
export class DonorAuthService {
  constructor(private readonly prisma: PrismaService) {}

  async register(input: unknown) {
    const data =
      input && typeof input === 'object' && !Array.isArray(input)
        ? (input as Record<string, unknown>)
        : {};
    const name = typeof data.name === 'string' ? data.name.trim() : '';
    const email =
      typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
    const phone = typeof data.phone === 'string' ? data.phone.trim() : '';
    const password = typeof data.password === 'string' ? data.password : '';

    if (!name || name.length > 100) {
      throw new BadRequestException('Nama wajib diisi dan maksimal 100 karakter.');
    }
    if (
      !email ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254
    ) {
      throw new BadRequestException('Email wajib diisi dengan format yang valid.');
    }
    if (!phone || phone.length < 8 || phone.length > 20) {
      throw new BadRequestException('Nomor telepon wajib diisi (8–20 karakter).');
    }
    if (
      password.length > PASSWORD_MAX_LENGTH ||
      !isPasswordValid(password)
    ) {
      throw new BadRequestException(
        'Password harus minimal 8 karakter, memiliki minimal 1 angka dan 1 karakter khusus.',
      );
    }

    const [existingByPhone, existingByEmail] = await Promise.all([
      this.prisma.client.orm.public.Donor.first({ phone }),
      this.prisma.client.orm.public.Donor.first({ email }),
    ]);

    if (
      existingByEmail &&
      existingByPhone?.id !== existingByEmail.id
    ) {
      throw new ConflictException('Email sudah terdaftar.');
    }

    let donor = existingByPhone;
    if (donor) {
      if (donor.email?.toLowerCase() !== email || donor.name !== name) {
        throw new ConflictException(
          'Nomor telepon sudah terdaftar dengan data yang berbeda.',
        );
      }
      if (donor.passwordHash) {
        throw new ConflictException('Akun dengan nomor telepon ini sudah terdaftar.');
      }
      donor = await this.prisma.client.orm.public.Donor.where({
        id: donor.id,
      }).update({ passwordHash: hashPassword(password) });
      if (!donor) {
        throw new ConflictException('Akun gagal diperbarui. Silakan coba kembali.');
      }
    } else {
      donor = await this.prisma.client.orm.public.Donor.create({
        name,
        email,
        phone,
        passwordHash: hashPassword(password),
      });
    }

    return this.createSession(donor);
  }

  async login(emailInput: unknown, passwordInput: unknown) {
    if (
      typeof emailInput !== 'string' ||
      typeof passwordInput !== 'string' ||
      passwordInput.length > PASSWORD_MAX_LENGTH
    ) {
      throw new UnauthorizedException(
        'Email atau password tidak valid.',
      );
    }

    const donor = await this.prisma.client.orm.public.Donor.first({
      email: emailInput.trim().toLowerCase(),
    });
    if (
      !donor?.passwordHash ||
      !verifyPassword(passwordInput, donor.passwordHash)
    ) {
      throw new UnauthorizedException('Email atau password tidak valid.');
    }

    return this.createSession(donor);
  }

  async getIdentity(token: string | null): Promise<FeedCareIdentity | null> {
    if (!token) return null;

    const session = await this.prisma.client.orm.public.DonorSession.first({
      tokenHash: hashToken(token),
    });
    if (!session || new Date(session.expiresAt).getTime() <= Date.now()) {
      return null;
    }

    const donor = await this.prisma.client.orm.public.Donor.first({
      id: session.donorId,
    });
    return donor?.email
      ? {
          id: donor.id,
          name: donor.name,
          email: donor.email,
          phone: donor.phone,
        }
      : null;
  }

  async logout(token: string | null) {
    if (!token) return;

    const session = await this.prisma.client.orm.public.DonorSession.first({
      tokenHash: hashToken(token),
    });
    if (session) {
      await this.prisma.client.orm.public.DonorSession.where({
        id: session.id,
      }).delete();
    }
  }

  private async createSession(donor: {
    id: string;
    name: string;
    email: string | null;
    phone: string;
  }) {
    if (!donor.email) {
      throw new ConflictException('Email akun belum tersedia.');
    }

    const token = randomBytes(32).toString('base64url');
    await this.prisma.client.orm.public.DonorSession.create({
      tokenHash: hashToken(token),
      donorId: donor.id,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
    });

    return {
      token,
      identity: {
        id: donor.id,
        name: donor.name,
        email: donor.email,
        phone: donor.phone,
      },
    };
  }
}
