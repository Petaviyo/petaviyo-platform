import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';

import { PrismaService } from '../../prisma/prisma.service.js';
import { DonorService } from './donor.service.js';

describe('DonorService', () => {
  let service: DonorService;
  const donorFirst = vi.fn();
  const prismaMock = {
    client: {
      orm: { public: { Donor: { first: donorFirst } } },
    },
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DonorService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();
    service = module.get<DonorService>(DonorService);
  });

  it('looks up a donor by a non-empty phone number', async () => {
    const donor = { id: 'donor-1', phone: '08123456789' };
    donorFirst.mockResolvedValue(donor);

    await expect(service.findByPhone(donor.phone)).resolves.toBe(donor);
    expect(donorFirst).toHaveBeenCalledWith({ phone: donor.phone });
  });

  it('rejects empty phone lookups rather than matching any donor', async () => {
    await expect(service.findByPhone(' ')).rejects.toThrow(BadRequestException);
    expect(donorFirst).not.toHaveBeenCalled();
  });

  it('rejects missing donor ids', async () => {
    donorFirst.mockResolvedValue(null);
    await expect(service.findById('missing')).rejects.toThrow(NotFoundException);
  });
});
