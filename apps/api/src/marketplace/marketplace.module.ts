import { Module } from '@nestjs/common';

import { AdminAuthModule } from '../admin-auth/admin-auth.module.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { UploadsModule } from '../common/uploads/uploads.module.js';
import { DonorModule } from '../feedcare/donor/donor.module.js';
import { CartModule } from './cart/cart.module.js';
import { MarketplacePaymentAdminController } from './orders/marketplace-payment-admin.controller.js';
import { MarketplaceOrderController } from './orders/order.controller.js';
import { MarketplaceOrderService } from './orders/order.service.js';
import { MarketplacePaymentProofService } from './orders/payment-proof.service.js';
import { MarketplaceProductController } from './reviews/review.controller.js';
import { ProductReviewService } from './reviews/review.service.js';

@Module({
  imports: [
    AdminAuthModule,
    CatalogModule,
    CartModule,
    DonorModule,
    UploadsModule,
  ],
  controllers: [
    MarketplaceOrderController,
    MarketplacePaymentAdminController,
    MarketplaceProductController,
  ],
  providers: [
    MarketplaceOrderService,
    MarketplacePaymentProofService,
    ProductReviewService,
  ],
})
export class MarketplaceModule {}
