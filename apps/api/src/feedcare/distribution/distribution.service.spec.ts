import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import type { AdminAuthService } from '../../admin-auth/admin-auth.service.js';
import type { AppLoggerService } from '../../common/logging/app-logger.service.js';
import type { ImageStorageService } from '../../common/uploads/image-storage.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { OrderService } from '../order/order.service.js';
import { DistributionService } from './distribution.service.js';

describe('DistributionService', () => {
  it('returns distribution progress and evidence for the member order history', async () => {
    const prisma = {
      client: {
        orm: {
          public: {
            FeedCareDistribution: {
              first: vi.fn().mockResolvedValue({
                id: 'distribution-1',
                status: 'VERIFIED',
                acceptedAt: '2026-12-03T09:00:00.000Z',
              }),
            },
            DistributionSubmission: {
              where: vi.fn(() => ({
                all: vi.fn().mockResolvedValue([
                  {
                    id: 'submission-1',
                    status: 'VERIFIED',
                    submittedAt: '2026-12-03T10:00:00.000Z',
                    verifiedAt: '2026-12-03T11:00:00.000Z',
                    rejectionReason: null,
                  },
                ]),
              })),
            },
            DistributionEvidence: {
              where: vi.fn(() => ({
                all: vi.fn().mockResolvedValue([
                  {
                    id: 'evidence-1',
                    imageUrl: '/uploads/distribution-proofs/evidence.jpg',
                    capturedAt: '2026-12-03T10:00:00.000Z',
                    latitude: -6.2,
                    longitude: 106.8,
                  },
                ]),
              })),
            },
          },
        },
      },
    };
    const orderService = {
      findOrderIdsForDonor: vi.fn().mockResolvedValue(['order-1']),
    };
    const service = new DistributionService(
      prisma as unknown as PrismaService,
      orderService as unknown as OrderService,
      {} as ImageStorageService,
      {} as AdminAuthService,
      {} as AppLoggerService,
    );

    await expect(service.listForDonor('donor-1')).resolves.toEqual([
      {
        orderId: 'order-1',
        status: 'VERIFIED',
        acceptedAt: '2026-12-03T09:00:00.000Z',
        submission: {
          status: 'VERIFIED',
          submittedAt: '2026-12-03T10:00:00.000Z',
          verifiedAt: '2026-12-03T11:00:00.000Z',
          rejectionReason: null,
          evidence: [
            {
              id: 'evidence-1',
              imageUrl: '/uploads/distribution-proofs/evidence.jpg',
              capturedAt: '2026-12-03T10:00:00.000Z',
            },
          ],
        },
      },
    ]);
    expect(orderService.findOrderIdsForDonor).toHaveBeenCalledWith('donor-1');
  });

  it('hides rejected distribution submissions from the member history', async () => {
    const evidenceWhere = vi.fn();
    const prisma = {
      client: {
        orm: {
          public: {
            FeedCareDistribution: {
              first: vi.fn().mockResolvedValue({
                id: 'distribution-1',
                status: 'REJECTED',
                acceptedAt: '2026-12-03T09:00:00.000Z',
              }),
            },
            DistributionSubmission: {
              where: vi.fn(() => ({
                all: vi.fn().mockResolvedValue([
                  {
                    id: 'submission-1',
                    status: 'REJECTED',
                    submittedAt: '2026-12-03T10:00:00.000Z',
                    verifiedAt: '2026-12-03T11:00:00.000Z',
                    rejectionReason: 'Foto kurang jelas.',
                  },
                ]),
              })),
            },
            DistributionEvidence: { where: evidenceWhere },
          },
        },
      },
    };
    const service = new DistributionService(
      prisma as unknown as PrismaService,
      { findOrderIdsForDonor: vi.fn().mockResolvedValue(['order-1']) } as unknown as OrderService,
      {} as ImageStorageService,
      {} as AdminAuthService,
      {} as AppLoggerService,
    );

    await expect(service.listForDonor('donor-1')).resolves.toEqual([
      {
        orderId: 'order-1',
        status: null,
        acceptedAt: null,
        submission: null,
      },
    ]);
    expect(evidenceWhere).not.toHaveBeenCalled();
  });

  it('requires at least three photos before storing or submitting evidence', async () => {
    const save = vi.fn();
    const service = new DistributionService(
      {} as PrismaService,
      {} as OrderService,
      { save, remove: vi.fn() } as unknown as ImageStorageService,
      {} as AdminAuthService,
      { error: vi.fn() } as unknown as AppLoggerService,
    );

    await expect(
      service.submit(
        'distribution-1',
        {
          id: 'distributor-1',
          name: 'Penyalur Petaviyo',
          email: 'penyalur@example.test',
          role: 'FEEDCARE_DISTRIBUTOR',
        },
        [
          { buffer: Buffer.from('one'), mimetype: 'image/jpeg', size: 3 },
          { buffer: Buffer.from('two'), mimetype: 'image/jpeg', size: 3 },
        ],
        [
          {
            latitude: -6.2,
            longitude: 106.8,
            capturedAt: new Date().toISOString(),
          },
          {
            latitude: -6.2,
            longitude: 106.8,
            capturedAt: new Date().toISOString(),
          },
        ],
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(save).not.toHaveBeenCalled();
  });
});
