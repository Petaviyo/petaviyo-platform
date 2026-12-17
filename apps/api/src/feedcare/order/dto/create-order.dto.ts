export class CreateOrderDto {
  phone!: string;
  itemId!: string;
  paymentMethod?: string;
  bank?: string;
}
