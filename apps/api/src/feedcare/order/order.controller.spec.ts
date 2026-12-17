import { Test, TestingModule } from '@nestjs/testing';
import { OrderController } from './order.controller.js';
import { OrderService } from './order.service.js';
import { DonorAuthService } from '../donor/donor-auth.service.js';
import { DonorSessionGuard } from '../donor/donor-session.guard.js';

describe('OrderController', () => {
  let controller: OrderController;
  const createOrder = vi.fn();
  const findForDonor = vi.fn();

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrderController],
      providers: [
        {
          provide: OrderService,
          useValue: {
            create: createOrder,
            findForDonor,
            findAll: vi.fn(),
            findOne: vi.fn(),
          },
        },
        { provide: DonorAuthService, useValue: { getIdentity: vi.fn() } },
        { provide: DonorSessionGuard, useValue: { canActivate: () => true } },
      ],
    }).compile();

    controller = module.get<OrderController>(OrderController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('uses the authenticated member phone, not a phone from the request body', async () => {
    const request = {
      feedCareMember: {
        id: 'donor-1',
        name: 'Member',
        email: 'member@example.com',
        phone: '08123456789',
      },
    };

    await controller.create(
      { phone: '08999999999', itemId: 'item-1' },
      request,
    );

    expect(createOrder).toHaveBeenCalledWith({
      phone: '08123456789',
      itemId: 'item-1',
    });
  });

  it('passes the selected payment method and bank to order creation', async () => {
    const request = {
      feedCareMember: {
        id: 'donor-1',
        name: 'Member',
        email: 'member@example.com',
        phone: '08123456789',
      },
    };

    await controller.create(
      {
        phone: '08999999999',
        itemId: 'item-1',
        paymentMethod: 'BANK_TRANSFER',
        bank: 'BCA',
      },
      request,
    );

    expect(createOrder).toHaveBeenCalledWith({
      phone: '08123456789',
      itemId: 'item-1',
      paymentMethod: 'BANK_TRANSFER',
      bank: 'BCA',
    });
  });

  it('returns order history for the authenticated member only', async () => {
    const request = {
      feedCareMember: {
        id: 'donor-1',
        name: 'Member',
        email: 'member@example.com',
        phone: '08123456789',
      },
    };

    await controller.findMine(request);

    expect(findForDonor).toHaveBeenCalledWith('donor-1');
  });
});