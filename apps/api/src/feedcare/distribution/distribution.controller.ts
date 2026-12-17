import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';

import { AdminSessionGuard } from '../../admin-auth/admin-session.guard.js';
import type {
  AdminIdentity,
  AuthenticatedRequest,
} from '../../admin-auth/admin-auth.types.js';
import { RequireAdminRoles } from '../../admin-auth/require-admin-roles.decorator.js';
import {
  MAX_UPLOAD_IMAGE_SIZE,
  type UploadedImage,
} from '../../common/uploads/image-storage.service.js';
import {
  CapturedDistributionPhoto,
  DistributionService,
  MAX_DISTRIBUTION_PHOTOS,
} from './distribution.service.js';

function requireIdentity(request: AuthenticatedRequest): AdminIdentity {
  if (!request.adminUser) {
    throw new BadRequestException('Login admin diperlukan.');
  }
  return request.adminUser;
}

function parsePhotoMetadata(value: unknown): CapturedDistributionPhoto[] {
  if (typeof value !== 'string') {
    throw new BadRequestException('Metadata GPS foto wajib dikirim.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new BadRequestException('Format metadata GPS foto tidak valid.');
  }

  if (!Array.isArray(parsed)) {
    throw new BadRequestException('Metadata GPS foto harus berupa daftar.');
  }

  return parsed.map((entry) => {
    if (!entry || typeof entry !== 'object') {
      throw new BadRequestException('Metadata GPS setiap foto tidak valid.');
    }

    const metadata = entry as Record<string, unknown>;
    if (
      typeof metadata.latitude !== 'number' ||
      typeof metadata.longitude !== 'number' ||
      typeof metadata.capturedAt !== 'string'
    ) {
      throw new BadRequestException(
        'Setiap foto wajib menyertakan koordinat dan waktu pengambilan.',
      );
    }

    return {
      latitude: metadata.latitude,
      longitude: metadata.longitude,
      capturedAt: metadata.capturedAt,
    };
  });
}

@Controller('feedcare/distributions')
@UseGuards(AdminSessionGuard)
export class DistributionController {
  constructor(private readonly distributionService: DistributionService) {}

  @Get()
  @RequireAdminRoles('ADMIN', 'FEEDCARE_DISTRIBUTOR')
  list(@Req() request: AuthenticatedRequest) {
    return this.distributionService.list(requireIdentity(request));
  }

  @Post('orders/:orderId/accept')
  @RequireAdminRoles('FEEDCARE_DISTRIBUTOR')
  accept(
    @Param('orderId') orderId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.distributionService.accept(orderId, requireIdentity(request));
  }

  @Post(':distributionId/submissions')
  @RequireAdminRoles('FEEDCARE_DISTRIBUTOR')
  @UseInterceptors(
    FilesInterceptor('photos', MAX_DISTRIBUTION_PHOTOS, {
      limits: {
        fileSize: MAX_UPLOAD_IMAGE_SIZE,
        files: MAX_DISTRIBUTION_PHOTOS,
      },
      fileFilter: (_request, file, callback) => {
        if (
          !['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)
        ) {
          callback(
            new BadRequestException('Format foto harus JPG, PNG, atau WebP.'),
            false,
          );
          return;
        }
        callback(null, true);
      },
    }),
  )
  submit(
    @Param('distributionId') distributionId: string,
    @Req() request: AuthenticatedRequest,
    @Body('metadata') metadata: unknown,
    @UploadedFiles() files?: UploadedImage[],
  ) {
    if (!files) {
      throw new BadRequestException('Ambil minimal 3 foto menggunakan kamera.');
    }
    return this.distributionService.submit(
      distributionId,
      requireIdentity(request),
      files,
      parsePhotoMetadata(metadata),
    );
  }

  @Patch(':distributionId/verify')
  @RequireAdminRoles('ADMIN')
  verify(
    @Param('distributionId') distributionId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.distributionService.verify(
      distributionId,
      requireIdentity(request),
    );
  }

  @Patch(':distributionId/reject')
  @RequireAdminRoles('ADMIN')
  reject(
    @Param('distributionId') distributionId: string,
    @Req() request: AuthenticatedRequest,
    @Body('reason') reason: unknown,
  ) {
    return this.distributionService.reject(
      distributionId,
      requireIdentity(request),
      reason,
    );
  }
}
