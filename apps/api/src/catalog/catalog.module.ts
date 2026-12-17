import { Module } from '@nestjs/common';

import { AdminAuthModule } from '../admin-auth/admin-auth.module.js';
import { UploadsModule } from '../common/uploads/uploads.module.js';
import { CategoryController } from './category/category.controller.js';
import { CategoryService } from './category/category.service.js';

import { SubcategoryController } from './subcategory/subcategory.controller.js';
import { SubcategoryService } from './subcategory/subcategory.service.js';

import { ItemController } from './item/item.controller.js';
import { ItemService } from './item/item.service.js';
import { ItemImageService } from './item/item-image.service.js';

@Module({
  imports: [AdminAuthModule, UploadsModule],
  controllers: [CategoryController, SubcategoryController, ItemController],
  providers: [
    CategoryService,
    SubcategoryService,
    ItemService,
    ItemImageService,
  ],
  exports: [ItemService],
})
export class CatalogModule {}
