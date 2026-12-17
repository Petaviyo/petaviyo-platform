import { Module } from '@nestjs/common';

import { CatalogModule } from '../../catalog/catalog.module.js';
import { DonorModule } from '../../feedcare/donor/donor.module.js';
import { CartController } from './cart.controller.js';
import { CartService } from './cart.service.js';

@Module({
  imports: [CatalogModule, DonorModule],
  controllers: [CartController],
  providers: [CartService],
  exports: [CartService],
})
export class CartModule {}
