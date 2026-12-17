export class CreateOrderDto {
  phone!: string;
  itemId?: string;
  items?: { itemId: string; quantity: number }[];
  paymentMethod?: string;
  bank?: string;
}
