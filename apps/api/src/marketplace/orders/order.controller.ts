import {
  Body,
  BadRequestException,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UploadedFile,
  UnauthorizedException,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

import {
  MAX_UPLOAD_IMAGE_SIZE,
  type UploadedImage,
} from '../../common/uploads/image-storage.service.js';
import type { FeedCareRequest } from '../../feedcare/donor/donor-session.guard.js';
import { DonorSessionGuard } from '../../feedcare/donor/donor-session.guard.js';
import { MarketplacePaymentProofService } from './payment-proof.service.js';
import { MarketplaceOrderService } from './order.service.js';

@Controller('marketplace')
export class MarketplaceOrderController {
  constructor(
    private readonly orderService: MarketplaceOrderService,
    private readonly paymentProofService: MarketplacePaymentProofService,
  ) {}

  @Get('shipping-options')
  getShippingOptions() {
    return this.orderService.getShippingOptions();
  }

  @Get('payment-options')
  getPaymentOptions() {
    return this.orderService.getPaymentOptions();
  }

  @UseGuards(DonorSessionGuard)
  @Post('checkout')
  checkout(
    @Body() data: Parameters<MarketplaceOrderService['checkout']>[1],
    @Req() request: Pick<FeedCareRequest, 'feedCareMember'>,
  ) {
    const donor = this.requireMember(request);
    return this.orderService.checkout(donor.id, data);
  }

  @UseGuards(DonorSessionGuard)
  @Get('orders/mine')
  findMine(@Req() request: Pick<FeedCareRequest, 'feedCareMember'>) {
    return this.orderService.findMine(this.requireMember(request).id);
  }

  @UseGuards(DonorSessionGuard)
  @Get('orders/:orderId/payment')
  getPayment(
    @Param('orderId') orderId: string,
    @Req() request: Pick<FeedCareRequest, 'feedCareMember'>,
  ) {
    return this.orderService.getPayment(
      this.requireMember(request).id,
      orderId,
    );
  }

  @UseGuards(DonorSessionGuard)
  @Patch('orders/:orderId/payment')
  selectPayment(
    @Param('orderId') orderId: string,
    @Body('method') method: unknown,
    @Req() request: Pick<FeedCareRequest, 'feedCareMember'>,
  ) {
    return this.orderService.selectPayment(
      this.requireMember(request).id,
      orderId,
      method,
    );
  }

  @UseGuards(DonorSessionGuard)
  @Post('orders/:orderId/payment/proof')
  @UseInterceptors(
    FileInterceptor('proof', {
      limits: { fileSize: MAX_UPLOAD_IMAGE_SIZE },
      fileFilter: (_request, file, callback) => {
        if (
          !['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)
        ) {
          callback(
            new BadRequestException(
              'Format bukti pembayaran harus JPG, PNG, atau WebP.',
            ),
            false,
          );
          return;
        }
        callback(null, true);
      },
    }),
  )
  submitPaymentProof(
    @Param('orderId') orderId: string,
    @UploadedFile() file: UploadedImage | undefined,
    @Req() request: Pick<FeedCareRequest, 'feedCareMember'>,
  ) {
    return this.paymentProofService.submitProof(
      this.requireMember(request).id,
      orderId,
      file,
    );
  }

  // Kirim bukti berupa URL (mis. data URL gambar dari browser) tanpa unggah
  // file. Dipakai deploy serverless (Vercel) yang filesystem-nya tidak permanen;
  // padanan PATCH /feedcare/payments/order/:orderId/proof.
  @UseGuards(DonorSessionGuard)
  @Patch('orders/:orderId/payment/proof')
  submitPaymentProofUrl(
    @Param('orderId') orderId: string,
    @Body('proofUrl') proofUrl: unknown,
    @Req() request: Pick<FeedCareRequest, 'feedCareMember'>,
  ) {
    return this.orderService.submitPaymentProof(
      this.requireMember(request).id,
      orderId,
      proofUrl,
    );
  }

  @UseGuards(DonorSessionGuard)
  @Post('orders/:orderId/cancel')
  cancel(
    @Param('orderId') orderId: string,
    @Req() request: Pick<FeedCareRequest, 'feedCareMember'>,
  ) {
    return this.orderService.cancel(this.requireMember(request).id, orderId);
  }

  private requireMember(request: Pick<FeedCareRequest, 'feedCareMember'>) {
    if (!request.feedCareMember) {
      throw new UnauthorizedException('Silakan masuk ke akun member.');
    }
    return request.feedCareMember;
  }
}
