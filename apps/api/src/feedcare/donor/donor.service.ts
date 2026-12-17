import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class DonorService {
  constructor(private readonly prisma: PrismaService) {}

  // Dipakai modul lain (Order). Mengembalikan null jika donor belum ada.
  async findByPhone(phone: string) {
    // Penjaga penting: filter ORM yang bernilai undefined diabaikan, sehingga
    // first({ phone: undefined }) akan mengembalikan donor MANA SAJA.
    if (typeof phone !== 'string' || !phone.trim()) {
      throw new BadRequestException('Nomor HP wajib diisi.');
    }

    return this.prisma.client.orm.public.Donor.first({ phone });
  }

  async findById(id: string) {
    if (typeof id !== 'string' || !id.trim()) {
      throw new BadRequestException('ID akun member wajib diisi.');
    }
    const donor = await this.prisma.client.orm.public.Donor.first({
      id: id.trim(),
    });
    if (!donor) throw new NotFoundException('Akun member tidak ditemukan.');
    return donor;
  }

}
