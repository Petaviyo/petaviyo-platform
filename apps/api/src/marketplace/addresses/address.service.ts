import { BadRequestException, Injectable } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service.js';

export type CreateMarketplaceAddress = {
  recipientName?: unknown;
  phone?: unknown;
  provinceCode?: unknown;
  province?: unknown;
  cityCode?: unknown;
  city?: unknown;
  districtCode?: unknown;
  district?: unknown;
  postalCode?: unknown;
  streetAddress?: unknown;
  buildingName?: unknown;
  details?: unknown;
  latitude?: unknown;
  longitude?: unknown;
};

@Injectable()
export class MarketplaceAddressService {
  constructor(private readonly prisma: PrismaService) {}

  async findForDonor(donorId: string) {
    const addresses = await this.prisma.client.orm.public.MarketplaceAddress.where({
      donorId,
    }).all();
    return addresses.sort(
      (left, right) =>
        Number(right.isDefault) - Number(left.isDefault) ||
        Date.parse(left.createdAt) - Date.parse(right.createdAt),
    );
  }

  async create(donorId: string, input: CreateMarketplaceAddress) {
    const recipientName = this.requiredText(input.recipientName, 'Nama lengkap');
    const phone = this.requiredText(input.phone, 'Nomor telepon');
    const provinceCode = this.requiredText(input.provinceCode, 'Provinsi');
    const province = this.requiredText(input.province, 'Provinsi');
    const cityCode = this.requiredText(input.cityCode, 'Kota atau kabupaten');
    const city = this.requiredText(input.city, 'Kota atau kabupaten');
    const districtCode = this.requiredText(input.districtCode, 'Kecamatan');
    const district = this.requiredText(input.district, 'Kecamatan');
    const postalCode = this.requiredText(input.postalCode, 'Kode pos');
    const streetAddress = this.requiredText(
      input.streetAddress,
      'Nama jalan dan nomor rumah',
    );
    const buildingName = this.optionalText(input.buildingName, 'Nama gedung');
    const details = this.optionalText(input.details, 'Detail lainnya');
    const latitude = this.coordinate(input.latitude, 'Latitude', -90, 90);
    const longitude = this.coordinate(input.longitude, 'Longitude', -180, 180);

    const addresses = await this.findForDonor(donorId);
    return this.prisma.client.orm.public.MarketplaceAddress.create({
      donorId,
      recipientName,
      phone,
      provinceCode,
      province,
      cityCode,
      city,
      districtCode,
      district,
      postalCode,
      streetAddress,
      buildingName,
      details,
      latitude,
      longitude,
      isDefault: addresses.length === 0,
    });
  }

  private requiredText(value: unknown, label: string) {
    if (typeof value !== 'string' || !value.trim() || value.length > 500) {
      throw new BadRequestException(`${label} wajib diisi (maksimal 500 karakter).`);
    }
    return value.trim();
  }

  private optionalText(value: unknown, label: string) {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string' || value.length > 500) {
      throw new BadRequestException(
        `${label} maksimal 500 karakter.`,
      );
    }
    return value.trim() || null;
  }

  private coordinate(value: unknown, label: string, min: number, max: number) {
    if (
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      value < min ||
      value > max
    ) {
      throw new BadRequestException(`${label} tidak valid.`);
    }
    return value;
  }
}
