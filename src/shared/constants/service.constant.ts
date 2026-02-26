export enum SERVICE_STATUS {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

// Simplified Excel import headers
export const SERVICE_HEADER_KEY_MAP: Record<string, string> = {
  'TÊN DỊCH VỤ': 'name',
  'GIÁ (VND)': 'price',
  'GIẢM GIÁ (VND)': 'discount',
  'MÔ TẢ': 'description',
  'ƯU ĐÃI KÈM THEO': 'complimentaries',
};

export const SERVICE_NUMBER_FIELDS = ['price', 'discount'];
