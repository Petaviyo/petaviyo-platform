import { Module } from '@nestjs/common';

import { AdminAuthModule } from '../admin-auth/admin-auth.module.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { UploadsModule } from '../common/uploads/uploads.module.js';
import { DonorModule } from '../feedcare/donor/donor.module.js';
import { CartModule } from './cart/cart.module.js';
import { MarketplaceAddressController } from './addresses/address.controller.js';
import { MarketplaceAddressService } from './addresses/address.service.js';
import { MarketplaceLocationDataController } from './location-data/location-data.controller.js';
import { MarketplaceLocationDataService } from './location-data/location-data.service.js';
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
    MarketplaceAddressController,
    MarketplaceLocationDataController,
  ],
  providers: [
    MarketplaceOrderService,
    MarketplacePaymentProofService,
    MarketplaceAddressService,
    MarketplaceLocationDataService,
    ProductReviewService,
  ],
})
export class MarketplaceModule {}
