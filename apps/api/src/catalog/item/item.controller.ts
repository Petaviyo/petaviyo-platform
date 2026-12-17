import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Put,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

import { AdminSessionGuard } from '../../admin-auth/admin-session.guard.js';
import { RequireAdminRoles } from '../../admin-auth/require-admin-roles.decorator.js';
import type { CreateItemDto } from './dto/create-item.dto.js';
import { ItemImageService, MAX_ITEM_IMAGE_SIZE } from './item-image.service.js';
import { ItemService } from './item.service.js';

@Controller('catalog/items')
export class ItemController {
  constructor(
    private readonly itemService: ItemService,
    private readonly itemImageService: ItemImageService,
  ) {}

  // GET: Daftar Item
  @Get()
  @UseGuards(AdminSessionGuard)
  @RequireAdminRoles('ADMIN')
  findAll() {
    return this.itemService.findAll();
  }

  // GET: Items khusus FeedCare, hanya yang aktif dan ditandai admin.
  @Get('feedcare')
  findFeedCareItems() {
    return this.itemService.findFeedCareItems();
  }

  @Get('public')
  findPublicProducts() {
    return this.itemService.findAvailableProducts();
  }

  @Get('stock')
  @UseGuards(AdminSessionGuard)
  @RequireAdminRoles('ADMIN')
  findStockItems() {
    return this.itemService.findStockItems();
  }

  @Get('marketplace')
  findMarketplaceItems(
    @Query('categoryId') categoryId?: string,
    @Query('subcategoryId') subcategoryId?: string,
    @Query('q') search?: string,
  ) {
    return this.itemService.findAvailableProducts({
      categoryId,
      subcategoryId,
      search,
    });
  }

  @Get('merchant-owners')
  @UseGuards(AdminSessionGuard)
  @RequireAdminRoles('ADMIN')
  findMerchantOwnerIds() {
    return this.itemService.findMerchantOwnerIds();
  }

  @Post('upload-image')
  @UseGuards(AdminSessionGuard)
  @RequireAdminRoles('ADMIN')
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: MAX_ITEM_IMAGE_SIZE },
      fileFilter: (_request, file, callback) => {
        if (
          !['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)
        ) {
          callback(
            new BadRequestException('Format gambar harus JPG, PNG, atau WebP.'),
            false,
          );
          return;
        }
        callback(null, true);
      },
    }),
  )
  uploadImage(
    @UploadedFile() file?: { buffer: Buffer; mimetype: string; size: number },
  ) {
    if (!file) {
      throw new BadRequestException(
        'Pilih gambar JPG, PNG, atau WebP dengan ukuran maksimal 2 MB.',
      );
    }
    return this.itemImageService.save(file);
  }

  @Patch(':id/stock')
  @UseGuards(AdminSessionGuard)
  @RequireAdminRoles('ADMIN')
  updateStock(@Param('id') id: string, @Body('stock') stock: unknown) {
    if (typeof stock !== 'number') {
      throw new BadRequestException(
        'Stok harus berupa bilangan bulat nol atau lebih.',
      );
    }
    return this.itemService.updateStock(id, stock);
  }

  @Post(':id/stock/restock')
  @UseGuards(AdminSessionGuard)
  @RequireAdminRoles('ADMIN')
  restock(
    @Param('id') id: string,
    @Body('quantityToAdd') quantityToAdd: unknown,
  ) {
    if (typeof quantityToAdd !== 'number') {
      throw new BadRequestException(
        'quantityToAdd harus berupa bilangan bulat lebih dari nol.',
      );
    }
    return this.itemService.restock(id, quantityToAdd);
  }

  @Patch(':id/variants/:variantId/stock')
  @UseGuards(AdminSessionGuard)
  @RequireAdminRoles('ADMIN')
  adjustVariantStock(
    @Param('id') id: string,
    @Param('variantId') variantId: string,
    @Body('adjustment') adjustment: unknown,
  ) {
    if (typeof adjustment !== 'number') {
      throw new BadRequestException(
        'adjustment harus berupa bilangan bulat bukan nol.',
      );
    }
    return this.itemService.adjustVariantStock(id, variantId, adjustment);
  }

  // GET: Detail Item
  @Get(':id')
  @UseGuards(AdminSessionGuard)
  @RequireAdminRoles('ADMIN')
  findOne(@Param('id') id: string) {
    return this.itemService.findOne(id);
  }

  // POST: Tambah Item
  @Post()
  @UseGuards(AdminSessionGuard)
  @RequireAdminRoles('ADMIN')
  create(@Body() data: CreateItemDto) {
    return this.itemService.create(data);
  }

  // PUT: Update seluruh / sebagian data Item
  @Put(':id')
  @UseGuards(AdminSessionGuard)
  @RequireAdminRoles('ADMIN')
  update(@Param('id') id: string, @Body() data: Partial<CreateItemDto>) {
    return this.itemService.update(id, data);
  }

  // PATCH: Ubah status aktif / nonaktif
  @Patch(':id/status')
  @UseGuards(AdminSessionGuard)
  @RequireAdminRoles('ADMIN')
  updateStatus(@Param('id') id: string, @Body('isActive') isActive: unknown) {
    if (typeof isActive !== 'boolean') {
      throw new BadRequestException('isActive harus berupa true atau false');
    }

    return this.itemService.updateStatus(id, isActive);
  }

  // DELETE: Hapus Item
  @Delete(':id')
  @UseGuards(AdminSessionGuard)
  @RequireAdminRoles('ADMIN')
  remove(@Param('id') id: string) {
    return this.itemService.remove(id);
  }
}
