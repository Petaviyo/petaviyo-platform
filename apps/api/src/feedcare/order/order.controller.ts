import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { FeedCareRequest } from '../donor/donor-session.guard.js';
import { DonorSessionGuard } from '../donor/donor-session.guard.js';

import { CreateOrderDto } from './dto/create-order.dto.js';
import { OrderService } from './order.service.js';

@Controller('feedcare/orders')
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @UseGuards(DonorSessionGuard)
  @Get('mine')
  findMine(
    @Req() request: Pick<FeedCareRequest, 'feedCareMember'>,
  ) {
    if (!request.feedCareMember) {
      throw new UnauthorizedException('Silakan masuk ke akun FeedCare.');
    }
    return this.orderService.findForDonor(request.feedCareMember.id);
  }

  @UseGuards(DonorSessionGuard)
  @Post()
  create(
    @Body() data: CreateOrderDto,
    @Req() request: Pick<FeedCareRequest, 'feedCareMember'>,
  ) {
    if (!request.feedCareMember) {
      throw new UnauthorizedException('Silakan masuk ke akun FeedCare.');
    }
    return this.orderService.create({
      phone: request.feedCareMember.phone,
      ...(data.itemId ? { itemId: data.itemId } : {}),
      ...(data.items ? { items: data.items } : {}),
      ...(data.paymentMethod ? { paymentMethod: data.paymentMethod } : {}),
      ...(data.bank ? { bank: data.bank } : {}),
    });
  }
}