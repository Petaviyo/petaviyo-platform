import { Controller, Get, Query } from '@nestjs/common';

import { MarketplaceLocationDataService } from './location-data.service.js';

@Controller('marketplace/location-data')
export class MarketplaceLocationDataController {
  constructor(
    private readonly locationDataService: MarketplaceLocationDataService,
  ) {}

  @Get('regions')
  getRegions(
    @Query('level') level?: string,
    @Query('parentCode') parentCode?: string,
  ) {
    return this.locationDataService.getRegions(level, parentCode);
  }

  @Get('search')
  search(
    @Query('q') query?: string,
    @Query('limit') limit?: string,
  ) {
    return this.locationDataService.search(query, limit);
  }
}
