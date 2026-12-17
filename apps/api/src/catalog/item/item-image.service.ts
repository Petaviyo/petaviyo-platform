import { Injectable } from '@nestjs/common';

import {
  ImageStorageService,
  MAX_UPLOAD_IMAGE_SIZE,
  type UploadedImage,
} from '../../common/uploads/image-storage.service.js';

export const MAX_ITEM_IMAGE_SIZE = MAX_UPLOAD_IMAGE_SIZE;

@Injectable()
export class ItemImageService {
  constructor(private readonly imageStorage: ImageStorageService) {}

  async save(file: UploadedImage) {
    const image = await this.imageStorage.save(file, 'items');
    return { imageUrl: image.url };
  }
}
