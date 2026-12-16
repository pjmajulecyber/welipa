import type { Card } from '@/api/schemas';

/** "08/28". */
export function cardExpiry(c: Pick<Card, 'expMonth' | 'expYear'>): string {
  return `${String(c.expMonth).padStart(2, '0')}/${String(c.expYear % 100).padStart(2, '0')}`;
}

export const brandName = (b: Card['brand']) => (b === 'VISA' ? 'Visa' : 'Mastercard');
