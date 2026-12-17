import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { AppLoggerService } from '../../common/logging/app-logger.service.js';
import {
  ImageStorageService,
  type UploadedImage,
} from '../../common/uploads/image-storage.service.js';
import { AdminAuthService } from '../../admin-auth/admin-auth.service.js';
import type { AdminIdentity } from '../../admin-auth/admin-auth.types.js';
import { isUniqueViolation } from '../../prisma/db-errors.js';
import type { DbContext } from '../../prisma/db-context.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { OrderService } from '../order/order.service.js';

export const MIN_DISTRIBUTION_PHOTOS = 3;
export const MAX_DISTRIBUTION_PHOTOS = 20;

export type CapturedDistributionPhoto = {
  latitude: number;
  longitude: number;
  capturedAt: string;
};

type StoredDistributionPhoto = CapturedDistributionPhoto & {
  imageUrl: string;
};

@Injectable()
export class DistributionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orderService: OrderService,
    private readonly imageStorage: ImageStorageService,
    private readonly adminAuth: AdminAuthService,
    private readonly appLogger: AppLoggerService,
  ) {}

  async list(actor: AdminIdentity) {
    const [paidOrders, distributions] = await Promise.all([
      this.orderService.findPaidProductOrders(),
      this.prisma.client.orm.public.FeedCareDistribution.all(),
    ]);
    const distributionsByOrder = new Map(
      distributions.map((distribution) => [distribution.orderId, distribution]),
    );

    const entries = await Promise.all(
      paidOrders.map(async ({ order, donor, item }) => {
        const distribution = distributionsByOrder.get(order.id) ?? null;
        if (
          actor.role === 'FEEDCARE_DISTRIBUTOR' &&
          distribution &&
          distribution.acceptedById !== actor.id
        ) {
          return null;
        }

        const acceptedBy = distribution
          ? await this.adminAuth.getUserIdentity(distribution.acceptedById)
          : null;
        const submissions = distribution
          ? await this.prisma.client.orm.public.DistributionSubmission.where({
              distributionId: distribution.id,
            }).all()
          : [];
        const submission =
          submissions
            .slice()
            .sort((left, right) =>
              right.submittedAt.localeCompare(left.submittedAt),
            )[0] ?? null;
        const evidence = submission
          ? await this.prisma.client.orm.public.DistributionEvidence.where({
              submissionId: submission.id,
            }).all()
          : [];
        const verifiedBy = submission?.verifiedById
          ? await this.adminAuth.getUserIdentity(submission.verifiedById)
          : null;

        return {
          orderId: order.id,
          orderNumber: order.orderNumber,
          buyerName: donor.name,
          itemName: item.name,
          quantity: order.quantity,
          totalAmount: String(order.totalAmount),
          distributionId: distribution?.id ?? null,
          status: distribution?.status ?? 'AVAILABLE',
          acceptedByName: acceptedBy?.name ?? null,
          acceptedAt: distribution?.acceptedAt ?? null,
          submission: submission
            ? {
                id: submission.id,
                status: submission.status,
                submittedAt: submission.submittedAt,
                verifiedByName: verifiedBy?.name ?? null,
                verifiedAt: submission.verifiedAt,
                rejectionReason: submission.rejectionReason,
                evidence: evidence.map((photo) => ({
                  id: photo.id,
                  imageUrl: photo.imageUrl,
                  latitude: photo.latitude,
                  longitude: photo.longitude,
                  capturedAt: photo.capturedAt,
                })),
              }
            : null,
        };
      }),
    );

    return entries.filter((entry) => entry !== null);
  }

  async listForDonor(donorId: string) {
    const orderIds = await this.orderService.findOrderIdsForDonor(donorId);

    return Promise.all(
      orderIds.map(async (orderId) => {
        const distribution =
          await this.prisma.client.orm.public.FeedCareDistribution.first({
            orderId,
          });
        if (!distribution) {
          return {
            orderId,
            status: null,
            acceptedAt: null,
            submission: null,
          };
        }

        const submissions =
          await this.prisma.client.orm.public.DistributionSubmission.where({
            distributionId: distribution.id,
          }).all();
        const submission =
          submissions
            .slice()
            .sort((left, right) =>
              right.submittedAt.localeCompare(left.submittedAt),
            )[0] ?? null;
        if (
          distribution.status !== 'VERIFIED' ||
          submission?.status !== 'VERIFIED'
        ) {
          return {
            orderId,
            status: null,
            acceptedAt: null,
            submission: null,
          };
        }

        const evidence = submission
          ? await this.prisma.client.orm.public.DistributionEvidence.where({
              submissionId: submission.id,
            }).all()
          : [];

        return {
          orderId,
          status: distribution.status,
          acceptedAt: distribution.acceptedAt,
          submission: submission
            ? {
                status: submission.status,
                submittedAt: submission.submittedAt,
                verifiedAt: submission.verifiedAt,
                rejectionReason: submission.rejectionReason,
                evidence: evidence.map((photo) => ({
                  id: photo.id,
                  imageUrl: photo.imageUrl,
                  capturedAt: photo.capturedAt,
                })),
              }
            : null,
        };
      }),
    );
  }

  async accept(orderId: string, actor: AdminIdentity) {
    try {
      return await this.prisma.client.transaction(async (tx) => {
        const { order } = await this.orderService.findPaidProductOrder(
          orderId,
          tx,
        );
        const existing = await tx.orm.public.FeedCareDistribution.first({
          orderId: order.id,
        });
        if (existing) {
          throw new ConflictException(
            'Pesanan ini sudah diterima untuk penyaluran.',
          );
        }

        return tx.orm.public.FeedCareDistribution.create({
          orderId: order.id,
          acceptedById: actor.id,
          status: 'ACCEPTED',
        });
      });
    } catch (error) {
      if (isUniqueViolation(error, 'orderId')) {
        throw new ConflictException(
          'Pesanan ini sudah diterima untuk penyaluran.',
        );
      }
      throw error;
    }
  }

  async submit(
    distributionId: string,
    actor: AdminIdentity,
    files: UploadedImage[],
    metadata: CapturedDistributionPhoto[],
  ) {
    if (
      files.length < MIN_DISTRIBUTION_PHOTOS ||
      files.length > MAX_DISTRIBUTION_PHOTOS ||
      metadata.length !== files.length
    ) {
      throw new BadRequestException(
        `Unggah ${MIN_DISTRIBUTION_PHOTOS}–${MAX_DISTRIBUTION_PHOTOS} foto kamera beserta lokasi untuk setiap foto.`,
      );
    }

    for (const photo of metadata) {
      if (
        !Number.isFinite(photo.latitude) ||
        photo.latitude < -90 ||
        photo.latitude > 90 ||
        !Number.isFinite(photo.longitude) ||
        photo.longitude < -180 ||
        photo.longitude > 180 ||
        Number.isNaN(Date.parse(photo.capturedAt))
      ) {
        throw new BadRequestException(
          'Setiap foto harus memiliki koordinat GPS dan waktu pengambilan yang valid.',
        );
      }
    }

    const distribution = await this.findDistribution(distributionId);
    this.assertAssignedTo(distribution, actor);
    if (!['ACCEPTED', 'REJECTED'].includes(distribution.status)) {
      throw new ConflictException(
        'Penyaluran ini tidak sedang menunggu dokumentasi.',
      );
    }

    const stored: Array<{ path: string; photo: StoredDistributionPhoto }> = [];
    try {
      for (let index = 0; index < files.length; index++) {
        const image = await this.imageStorage.save(
          files[index],
          'distribution-proofs',
        );
        stored.push({
          path: image.path,
          photo: {
            ...metadata[index],
            capturedAt: new Date(metadata[index].capturedAt).toISOString(),
            imageUrl: image.url,
          },
        });
      }

      return await this.prisma.client.transaction(async (tx) => {
        const current = await this.findDistribution(distributionId, tx);
        this.assertAssignedTo(current, actor);
        if (!['ACCEPTED', 'REJECTED'].includes(current.status)) {
          throw new ConflictException(
            'Status penyaluran berubah. Muat ulang halaman sebelum mengirim.',
          );
        }

        const updated = await tx.orm.public.FeedCareDistribution.where({
          id: distributionId,
          status: current.status,
          acceptedById: actor.id,
        }).update({ status: 'SUBMITTED' });
        if (!updated) {
          throw new ConflictException(
            'Status penyaluran berubah. Muat ulang halaman sebelum mengirim.',
          );
        }

        const submission = await tx.orm.public.DistributionSubmission.create({
          distributionId,
          status: 'PENDING',
        });
        for (const { photo } of stored) {
          await tx.orm.public.DistributionEvidence.create({
            submissionId: submission.id,
            imageUrl: photo.imageUrl,
            latitude: photo.latitude,
            longitude: photo.longitude,
            capturedAt: photo.capturedAt,
          });
        }

        return { id: submission.id, status: 'PENDING' };
      });
    } catch (error) {
      await Promise.all(
        stored.map(async ({ path, photo }) => {
          try {
            await this.imageStorage.remove(path);
          } catch (cleanupError) {
            this.appLogger.error(
              'DistributionService',
              'DISTRIBUTION_EVIDENCE_CLEANUP_FAILED',
              cleanupError,
              { distributionId, imageUrl: photo.imageUrl },
            );
          }
        }),
      );
      throw error;
    }
  }

  async verify(distributionId: string, actor: AdminIdentity) {
    return this.review(distributionId, actor, true, null);
  }

  async reject(
    distributionId: string,
    actor: AdminIdentity,
    reasonInput: unknown,
  ) {
    const reason = typeof reasonInput === 'string' ? reasonInput.trim() : '';
    if (!reason || reason.length > 500) {
      throw new BadRequestException(
        'Alasan penolakan wajib diisi (maksimal 500 karakter).',
      );
    }
    return this.review(distributionId, actor, false, reason);
  }

  async getUserIdentity(userId: string) {
    return this.adminAuth.getUserIdentity(userId);
  }

  private async review(
    distributionId: string,
    actor: AdminIdentity,
    approved: boolean,
    rejectionReason: string | null,
  ) {
    return this.prisma.client.transaction(async (tx) => {
      const distribution = await this.findDistribution(distributionId, tx);
      if (distribution.status !== 'SUBMITTED') {
        throw new ConflictException(
          'Hanya bukti penyaluran yang menunggu verifikasi dapat diproses.',
        );
      }

      const submissions = await tx.orm.public.DistributionSubmission.where({
        distributionId,
      }).all();
      const submission = submissions
        .slice()
        .sort((left, right) =>
          right.submittedAt.localeCompare(left.submittedAt),
        )[0];
      if (!submission || submission.status !== 'PENDING') {
        throw new ConflictException(
          'Bukti penyaluran terbaru tidak sedang menunggu verifikasi.',
        );
      }

      const now = new Date().toISOString();
      const updatedSubmission =
        await tx.orm.public.DistributionSubmission.where({
          id: submission.id,
          status: 'PENDING',
        }).update({
          status: approved ? 'VERIFIED' : 'REJECTED',
          verifiedById: actor.id,
          verifiedAt: now,
          rejectionReason,
        });
      if (!updatedSubmission) {
        throw new ConflictException(
          'Bukti penyaluran sudah diproses oleh admin lain.',
        );
      }

      const updatedDistribution =
        await tx.orm.public.FeedCareDistribution.where({
          id: distributionId,
          status: 'SUBMITTED',
        }).update({
          status: approved ? 'VERIFIED' : 'REJECTED',
        });
      if (!updatedDistribution) {
        throw new ConflictException(
          'Status penyaluran berubah. Muat ulang halaman.',
        );
      }

      return {
        id: updatedDistribution.id,
        status: updatedDistribution.status,
        submissionId: updatedSubmission.id,
      };
    });
  }

  private async findDistribution(
    id: string,
    db: DbContext = this.prisma.client,
  ) {
    const distribution = await db.orm.public.FeedCareDistribution.first({
      id,
    });
    if (!distribution) {
      throw new NotFoundException('Data penyaluran tidak ditemukan.');
    }
    return distribution;
  }

  private assertAssignedTo(
    distribution: { acceptedById: string },
    actor: AdminIdentity,
  ) {
    if (
      actor.role === 'FEEDCARE_DISTRIBUTOR' &&
      distribution.acceptedById !== actor.id
    ) {
      throw new ConflictException(
        'Tugas ini diterima oleh akun penyalur lain.',
      );
    }
  }
}
