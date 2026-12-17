import { BadRequestException, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const MAX_UPLOAD_IMAGE_SIZE = 2 * 1024 * 1024;
export type ImageUploadDirectory =
  | 'items'
  | 'payment-proofs'
  | 'distribution-proofs';

export type UploadedImage = {
  buffer: Buffer;
  mimetype: string;
  size: number;
};

const IMAGE_FORMATS = {
  'image/jpeg': {
    extension: 'jpg',
    matches: (buffer: Buffer) =>
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff,
  },
  'image/png': {
    extension: 'png',
    matches: (buffer: Buffer) =>
      buffer.length >= 8 &&
      buffer
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
  },
  'image/webp': {
    extension: 'webp',
    matches: (buffer: Buffer) =>
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP',
  },
} as const;

@Injectable()
export class ImageStorageService {
  async save(file: UploadedImage, directoryName: ImageUploadDirectory) {
    const format = IMAGE_FORMATS[file.mimetype as keyof typeof IMAGE_FORMATS];

    if (file.size > MAX_UPLOAD_IMAGE_SIZE) {
      throw new BadRequestException('Ukuran gambar maksimal 2 MB.');
    }
    if (!format || !format.matches(file.buffer)) {
      throw new BadRequestException(
        'Isi file tidak cocok dengan format gambar JPG, PNG, atau WebP.',
      );
    }

    const directory = join(process.cwd(), 'uploads', directoryName);
    const filename = `${randomUUID()}.${format.extension}`;
    const path = join(directory, filename);
    await mkdir(directory, { recursive: true });
    await writeFile(path, file.buffer, { flag: 'wx' });

    return {
      url: `/uploads/${directoryName}/${filename}`,
      path,
    };
  }

  async remove(path: string) {
    await unlink(path);
  }
}
