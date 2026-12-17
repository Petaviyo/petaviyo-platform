export const MARKETPLACE_SHIPPING_OPTIONS = [
  { code: 'JNE_REG', name: 'JNE Regular', fee: '12000', estimate: '2-4 hari' },
  { code: 'JNT_EZ', name: 'J&T EZ', fee: '15000', estimate: '2-4 hari' },
  {
    code: 'SICEPAT_REG',
    name: 'SiCepat REG',
    fee: '13000',
    estimate: '2-4 hari',
  },
] as const;

export const MARKETPLACE_PAYMENT_OPTIONS = [
  { code: 'QRIS', name: 'QRIS' },
  { code: 'BANK_TRANSFER:BCA', name: 'Transfer Bank BCA' },
  { code: 'BANK_TRANSFER:BNI', name: 'Transfer Bank BNI' },
  { code: 'BANK_TRANSFER:BRI', name: 'Transfer Bank BRI' },
  { code: 'BANK_TRANSFER:MANDIRI', name: 'Transfer Bank Mandiri' },
] as const;
