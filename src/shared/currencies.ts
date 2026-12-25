export interface CurrencyOption {
  code: string;
  label: string;
  symbol: string;
  country: string;
  decimals: number;
}

export const GLOBAL_CURRENCIES: CurrencyOption[] = [
  { code: 'AED', label: 'AED', symbol: 'AED', country: 'United Arab Emirates', decimals: 2 },
  { code: 'SAR', label: 'SAR', symbol: 'SAR', country: 'Saudi Arabia', decimals: 2 },
  { code: 'QAR', label: 'QAR', symbol: 'QAR', country: 'Qatar', decimals: 2 },
  { code: 'KWD', label: 'KWD', symbol: 'KWD', country: 'Kuwait', decimals: 2 },
  { code: 'BHD', label: 'BHD', symbol: 'BHD', country: 'Bahrain', decimals: 2 },
  { code: 'OMR', label: 'OMR', symbol: 'OMR', country: 'Oman', decimals: 2 },
  { code: 'USD', label: 'USD', symbol: '$', country: 'United States', decimals: 2 },
  { code: 'EUR', label: 'EUR', symbol: '€', country: 'European Union', decimals: 2 },
  { code: 'GBP', label: 'GBP', symbol: '£', country: 'United Kingdom', decimals: 2 },
  { code: 'PKR', label: 'PKR', symbol: 'Rs', country: 'Pakistan', decimals: 2 },
  { code: 'INR', label: 'INR', symbol: '₹', country: 'India', decimals: 2 },
  { code: 'BDT', label: 'BDT', symbol: '৳', country: 'Bangladesh', decimals: 2 },
  { code: 'CAD', label: 'CAD', symbol: 'CA$', country: 'Canada', decimals: 2 },
  { code: 'AUD', label: 'AUD', symbol: 'A$', country: 'Australia', decimals: 2 },
  { code: 'SGD', label: 'SGD', symbol: 'S$', country: 'Singapore', decimals: 2 },
  { code: 'MYR', label: 'MYR', symbol: 'RM', country: 'Malaysia', decimals: 2 },
  { code: 'TRY', label: 'TRY', symbol: '₺', country: 'Turkey', decimals: 2 },
  { code: 'EGP', label: 'EGP', symbol: 'EGP', country: 'Egypt', decimals: 2 },
  { code: 'JOD', label: 'JOD', symbol: 'JOD', country: 'Jordan', decimals: 2 },
  { code: 'MAD', label: 'MAD', symbol: 'MAD', country: 'Morocco', decimals: 2 },
  { code: 'CHF', label: 'CHF', symbol: 'CHF', country: 'Switzerland', decimals: 2 },
  { code: 'JPY', label: 'JPY', symbol: '¥', country: 'Japan', decimals: 0 },
  { code: 'CNY', label: 'CNY', symbol: '¥', country: 'China', decimals: 2 },
  { code: 'KRW', label: 'KRW', symbol: '₩', country: 'South Korea', decimals: 0 },
  { code: 'PHP', label: 'PHP', symbol: '₱', country: 'Philippines', decimals: 2 },
  { code: 'IDR', label: 'IDR', symbol: 'Rp', country: 'Indonesia', decimals: 0 },
  { code: 'THB', label: 'THB', symbol: '฿', country: 'Thailand', decimals: 2 },
  { code: 'NGN', label: 'NGN', symbol: '₦', country: 'Nigeria', decimals: 2 },
  { code: 'ZAR', label: 'ZAR', symbol: 'R', country: 'South Africa', decimals: 2 },
  { code: 'BRL', label: 'BRL', symbol: 'R$', country: 'Brazil', decimals: 2 },
  { code: 'MXN', label: 'MXN', symbol: 'MX$', country: 'Mexico', decimals: 2 },
  { code: 'RUB', label: 'RUB', symbol: '₽', country: 'Russia', decimals: 2 },
];

export const CURRENCY_CACHE_KEY = 'martdubai_active_currency_v1';

export function getCurrencyByCode(code?: string | null): CurrencyOption {
  const clean = String(code || 'AED').toUpperCase().trim();
  return GLOBAL_CURRENCIES.find((c) => c.code === clean) || GLOBAL_CURRENCIES[0];
}
