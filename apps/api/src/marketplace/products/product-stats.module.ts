import { Global, Module } from '@nestjs/common';

import { PRODUCT_STATS_PROVIDER } from '../../catalog/item/product-stats.js';
import { MarketplaceProductStatsService } from './product-stats.service.js';

// Global agar ItemService (modul catalog) bisa menerima statistik produk tanpa
// catalog mengimpor modul marketplace (marketplace sudah mengimpor catalog).
@Global()
@Module({
  providers: [
    MarketplaceProductStatsService,
    {
      provide: PRODUCT_STATS_PROVIDER,
      useExisting: MarketplaceProductStatsService,
    },
  ],
  exports: [PRODUCT_STATS_PROVIDER],
})
export class MarketplaceProductStatsModule {}
