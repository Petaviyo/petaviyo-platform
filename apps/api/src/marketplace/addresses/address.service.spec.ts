import { BadRequestException } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service.js';
import { MarketplaceAddressService } from './address.service.js';

describe('MarketplaceAddressService', () => {
  const allAddresses = vi.fn();
  const createAddress = vi.fn();
  const whereAddresses = vi.fn(() => ({ all: allAddresses }));
  const service = new MarketplaceAddressService({
    client: {
      orm: {
        public: {
          MarketplaceAddress: {
            where: whereAddresses,
            create: createAddress,
          },
        },
      },
    },
  } as unknown as PrismaService);
  const address = {
    recipientName: 'Buyer',
    phone: '08123456789',
    provinceCode: '31',
    province: 'DKI Jakarta',
    cityCode: '3171',
    city: 'Jakarta Selatan',
    districtCode: '317104',
    district: 'Kebayoran Baru',
    postalCode: '12110',
    streetAddress: 'Jalan Melati 10',
    buildingName: null,
    details: null,
    latitude: -6.24,
    longitude: 106.8,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    allAddresses.mockResolvedValue([]);
    createAddress.mockImplementation(async (data: Record<string, unknown>) => data);
  });

  it('creates an owned default address for the first saved location', async () => {
    const result = await service.create('buyer-1', address);

    expect(whereAddresses).toHaveBeenCalledWith({ donorId: 'buyer-1' });
    expect(createAddress).toHaveBeenCalledWith({
      ...address,
      donorId: 'buyer-1',
      isDefault: true,
    });
    expect(result).toMatchObject({
      donorId: 'buyer-1',
      latitude: -6.24,
      longitude: 106.8,
      isDefault: true,
    });
  });

  it('rejects invalid coordinates before persisting an address', async () => {
    await expect(
      service.create('buyer-1', { ...address, latitude: 91 }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(createAddress).not.toHaveBeenCalled();
  });
});
