import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { PrismaModule } from './prisma/prisma.module.js';
import { PrismaService } from './prisma/prisma.service.js';
import { LoggingModule } from './common/logging/logging.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { AdminAuthModule } from './admin-auth/admin-auth.module.js';
import { CartModule } from './marketplace/cart/cart.module.js';
import { MarketplaceModule } from './marketplace/marketplace.module.js';
import { DonorModule } from './feedcare/donor/donor.module.js';
import { PaymentModule } from './feedcare/payment/payment.module.js';
import { OrderModule } from './feedcare/order/order.module.js';
import { OrderService } from './feedcare/order/order.service.js';
import { UploadsModule } from './common/uploads/uploads.module.js';
import { DistributionService } from './feedcare/distribution/distribution.service.js';
import { MemberDistributionController } from './feedcare/distribution/member-distribution.controller.js';

// Bukti pembayaran di Vercel dikirim sebagai data URL gambar (dikompres di
// browser), karena filesystem Vercel tidak permanen untuk unggahan file.
const MAX_PROOF_DATA_URL_LENGTH = 1_500_000;
const PROOF_DATA_URL = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;
// FeedCare: PATCH /feedcare/payments/order/:id/proof
// Marketplace: PATCH /marketplace/orders/:id/payment/proof
const PROOF_ROUTE =
  /^\/(feedcare\/payments\/order\/[^/]+\/proof|marketplace\/orders\/[^/]+\/payment\/proof)\/?(\?.*)?$/;

export function isAcceptedProofUrl(value: unknown) {
  if (typeof value !== 'string') return false;
  if (value.length > MAX_PROOF_DATA_URL_LENGTH) return false;
  if (PROOF_DATA_URL.test(value)) return true;
  try {
    return new URL(value).protocol === 'https:' && value.length <= 2048;
  } catch {
    return false;
  }
}

function validateProof(req: Request, res: Response, next: NextFunction) {
  if (req.method === 'PATCH' && PROOF_ROUTE.test(req.url)) {
    const body = req.body as { proofUrl?: unknown } | undefined;
    if (!isAcceptedProofUrl(body?.proofUrl)) {
      res.status(400).json({
        message:
          'Bukti pembayaran harus berupa gambar JPG, PNG, atau WebP (maks. ±1 MB).',
      });
      return;
    }
  }
  next();
}

// Hanya GET feedcare/distributions/mine (kabar penyaluran milik member);
// endpoint admin penyaluran tetap tidak dibuka di Vercel.
@Module({
  imports: [AdminAuthModule, DonorModule, OrderModule, UploadsModule],
  controllers: [MemberDistributionController],
  providers: [DistributionService],
})
class MemberDistributionModule {}

@Module({
  imports: [
    PrismaModule,
    LoggingModule,
    CatalogModule,
    AdminAuthModule,
    DonorModule,
    PaymentModule,
    OrderModule,
    CartModule,
    MarketplaceModule,
    MemberDistributionModule,
  ],
})
export class WebIntegrationModule {}

let boot: ReturnType<typeof create> | undefined;
async function create() {
  const app = await NestFactory.create<NestExpressApplication>(
    WebIntegrationModule,
    { logger: ['error', 'warn'], abortOnError: false, bodyParser: false },
  );
  app.useBodyParser('json', { limit: '2mb' });
  app.useBodyParser('urlencoded', { extended: true, limit: '100kb' });
  app.use(validateProof);
  await app.init();
  return app;
}

export async function getApplication() {
  try {
    return await (boot ??= create());
  } catch (e) {
    boot = undefined;
    throw e;
  }
}

export async function checkDatabase() {
  const app = await getApplication();
  return !!app.get(PrismaService).client;
}

// Fungsi serverless tidak hidup terus, jadi timer kedaluwarsa di OrderService
// tidak bisa diandalkan. Gateway memanggil ini sebelum request FeedCare agar
// stok dari order yang lewat 10 menit dikembalikan. Dibatasi tiap 15 detik.
let lastSweep = 0;
export async function sweepExpiredFeedCarePayments() {
  const now = Date.now();
  if (now - lastSweep < 15_000) return;
  lastSweep = now;
  const app = await getApplication();
  await app.get(OrderService).expireUnpaidOrders();
}
