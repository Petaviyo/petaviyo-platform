import { Module } from '@nestjs/common';

import { AdminAuthModule } from './admin-auth/admin-auth.module.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { LoggingModule } from './common/logging/logging.module.js';
import { DonorModule } from './feedcare/donor/donor.module.js';
import { OrderModule } from './feedcare/order/order.module.js';
import { PaymentModule } from './feedcare/payment/payment.module.js';
import { DistributionModule } from './feedcare/distribution/distribution.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { CartModule } from './marketplace/cart/cart.module.js';
import { MarketplaceModule } from './marketplace/marketplace.module.js';
import { MarketplaceProductStatsModule } from './marketplace/products/product-stats.module.js';

@Module({
  imports: [
    LoggingModule,
    PrismaModule,
    AdminAuthModule,
    DonorModule,
    CatalogModule,
    OrderModule,
    PaymentModule,
    DistributionModule,
    CartModule,
    MarketplaceModule,
    MarketplaceProductStatsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
