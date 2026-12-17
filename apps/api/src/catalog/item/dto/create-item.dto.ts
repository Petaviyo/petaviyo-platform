
export interface CreateItemSpecificationDto {
  name: string;
  value: string;
}

export interface ItemVariantDto {
  id?: string;
  name: string;
  price: string;
  stock: number;
}

export interface CreateItemDto {
  // Item Code dibuat otomatis oleh backend
  // Tetap optional untuk kompatibilitas proses update
  itemCode?: string;

  name: string;
  itemType?: string;
  description?: string;
  price: string;
  imageUrl?: string;
  categoryId: string;
  subcategoryId: string;
  ownerType?: string;
  ownerId?: string;
  specifications?: CreateItemSpecificationDto[];
  variants?: ItemVariantDto[];
}
