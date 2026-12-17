// Statistik penjualan produk (rating, jumlah ulasan, jumlah terjual) berasal dari
// tabel milik modul marketplace. Catalog tidak boleh membaca tabel itu langsung,
// jadi catalog hanya mendefinisikan kontraknya di sini. Modul marketplace yang
// menyediakan implementasinya lewat token PRODUCT_STATS_PROVIDER.

export const PRODUCT_STATS_PROVIDER = Symbol('PRODUCT_STATS_PROVIDER');

export type ProductStats = {
  averageRating: number | null;
  reviewCount: number;
  soldCount: number;
};

export interface ProductStatsProvider {
  forItems(itemIds: string[]): Promise<Map<string, ProductStats>>;
}

export const EMPTY_PRODUCT_STATS: ProductStats = {
  averageRating: null,
  reviewCount: 0,
  soldCount: 0,
};
