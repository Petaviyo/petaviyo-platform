import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';

import { hashPassword, verifyPassword } from '../../common/auth/password.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { DonorAuthService } from './donor-auth.service.js';

describe('DonorAuthService', () => {
  let service: DonorAuthService;
  const donorWhereUpdate = vi.fn();
  const sessionWhereDelete = vi.fn();
  const donorModel = {
    first: vi.fn(),
    create: vi.fn(),
    where: vi.fn(() => ({ update: donorWhereUpdate })),
  };
  const sessionModel = {
    first: vi.fn(),
    create: vi.fn(),
    where: vi.fn(() => ({ delete: sessionWhereDelete })),
  };
  const prismaMock = {
    client: {
      orm: {
        public: {
          Donor: donorModel,
          DonorSession: sessionModel,
        },
      },
    },
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DonorAuthService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();
    service = module.get<DonorAuthService>(DonorAuthService);
  });

  it('hashes a new member password and stores only a hashed session token', async () => {
    donorModel.first.mockResolvedValue(null);
    donorModel.create.mockImplementation(async (input: Record<string, string>) => ({
      id: 'donor-1',
      ...input,
    }));
    sessionModel.create.mockResolvedValue({});

    const result = await service.register({
      name: 'Member',
      email: 'member@example.com',
      phone: '08123456789',
      password: 'secure123!',
    });

    const savedDonor = donorModel.create.mock.calls[0][0] as {
      passwordHash: string;
    };
    const savedSession = sessionModel.create.mock.calls[0][0] as {
      tokenHash: string;
    };
    expect(verifyPassword('secure123!', savedDonor.passwordHash)).toBe(true);
    expect(savedSession.tokenHash).not.toBe(result.token);
    expect(result.identity).toEqual({
      id: 'donor-1',
      name: 'Member',
      email: 'member@example.com',
      phone: '08123456789',
    });
  });

  it('rejects invalid credentials without revealing whether the email exists', async () => {
    donorModel.first.mockResolvedValue(null);
    await expect(service.login('member@example.com', 'wrong')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('logs in with a valid email and password', async () => {
    donorModel.first.mockResolvedValue({
      id: 'donor-1',
      name: 'Member',
      email: 'member@example.com',
      phone: '08123456789',
      passwordHash: hashPassword('secure123!'),
    });
    sessionModel.create.mockResolvedValue({});

    await expect(
      service.login('member@example.com', 'secure123!'),
    ).resolves.toMatchObject({
      identity: {
        id: 'donor-1',
        email: 'member@example.com',
        phone: '08123456789',
      },
    });
    expect(donorModel.first).toHaveBeenCalledWith({
      email: 'member@example.com',
    });
  });

  it('rejects registration when the phone belongs to different member data', async () => {
    donorModel.first
      .mockResolvedValueOnce({
        id: 'donor-existing',
        name: 'Existing',
        email: 'existing@example.com',
        phone: '08123456789',
        passwordHash: null,
      })
      .mockResolvedValueOnce(null);

    await expect(
      service.register({
        name: 'Different',
        email: 'existing@example.com',
        phone: '08123456789',
        password: 'secure123!',
      }),
    ).rejects.toThrow(ConflictException);
  });
});
