import type {
  AnalyticsSummary,
  Banner,
  Category,
  DealSection,
  DiscountCode,
  LiveVisitorsSnapshot,
  Product,
  StoreSettings,
} from '../shared/types';
import { handleFirebaseApiRequest, pingVisitorInFirebase } from './firebaseStore';

export interface StorefrontPayload {
  settings: StoreSettings;
  categories: Category[];
  banners: Banner[];
  products: Product[];
  heroProducts: Product[];
  dealSections: DealSection[];
  bestSellerIds: number[];
  _needsSeed?: boolean;
}

export class StaticHostError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StaticHostError';
  }
}

export function isGitHubPagesWithoutApi(): boolean {
  return false;
}

export function setStaticMode(_enabled: boolean): void {
  // Firebase Firestore powers every deployment (including GitHub Pages)
}

export function isStaticMode(): boolean {
  return false;
}

export function hasExternalApiBase(): boolean {
  return true;
}

export async function apiFetch<T = any>(
  url: string,
  options: RequestInit = {},
  _token?: string | null,
): Promise<T> {
  if (url.startsWith('/api/')) {
    return handleFirebaseApiRequest<T>(url, options);
  }
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return (await res.json()) as T;
}

export function getVisitorSessionId(): string {
  const key = 'nibbo_visitor_sid';
  try {
    let sid = sessionStorage.getItem(key);
    if (!sid) {
      sid =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `v-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem(key, sid);
    }
    return sid;
  } catch {
    return `v-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function sendVisitorHeartbeat(payload: {
  page: string;
  path: string;
  productId?: number | null;
  isNewPageView?: boolean;
}) {
  const sessionId = getVisitorSessionId();
  void pingVisitorInFirebase({
    sessionId,
    page: payload.page,
    path: payload.path,
    productId: payload.productId ?? null,
  });
}

export function sendVisitorEvent(
  _eventType: 'add_to_cart' | 'checkout_open' | 'product_view' | 'page_view',
  _path: string,
  _productId?: number | null,
) {
  // Avoid extra Firestore writes on every click to preserve free-tier quota
}

export function sendVisitorLeave() {
  // Handled automatically by last-seen cutoff window in Admin live visitors view
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = (phone || '').replace(/[^\d]/g, '').replace(/^00/, '');
  if (!digits) return '';
  const msg = encodeURIComponent(message || 'Hi, I need help with my order.');
  return `https://wa.me/${digits}?text=${msg}`;
}

export interface ImageUploadOptions {
  maxSide?: number;
  maxChars?: number;
  quality?: number;
}

export async function fileToDataUrl(file: File, options: ImageUploadOptions = {}): Promise<string> {
  const maxSide = options.maxSide ?? 640;
  const maxChars = options.maxChars ?? 180_000;
  const baseQuality = options.quality ?? 0.78;

  return new Promise((resolve, reject) => {
    if (file.size > 8 * 1024 * 1024) {
      return reject(new Error('Image must be 8 MB or smaller.'));
    }
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      if (rawUrl.length <= Math.min(140_000, maxChars)) {
        resolve(rawUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const sides = [maxSide, 1120, 960, 800, 640, 520].filter(
          (v, idx, arr) => v <= maxSide && arr.indexOf(v) === idx,
        );
        const qualities = [baseQuality, 0.68, 0.56, 0.45, 0.36];
        let best = rawUrl;

        for (const side of sides) {
          const scale = Math.min(1, side / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) break;
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          for (const q of qualities) {
            const candidate = canvas.toDataURL('image/webp', q);
            best = candidate;
            if (candidate.length <= maxChars) {
              resolve(candidate);
              return;
            }
          }
        }

        if (best.length > maxChars) {
          reject(
            new Error(
              'This image is too detailed to upload directly. Please use a smaller JPG/WebP image or paste an HTTPS image URL.',
            ),
          );
          return;
        }
        resolve(best);
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadImageFile(
  file: File,
  token: string,
  options?: ImageUploadOptions,
): Promise<string> {
  const dataUrl = await fileToDataUrl(file, options);
  const res = await apiFetch<{ url: string }>(
    '/api/admin/upload',
    { method: 'POST', body: JSON.stringify({ dataUrl }) },
    token,
  );
  return res.url;
}

export function getAnalyticsLabel(range: string): string {
  switch (range) {
    case 'today': return 'Today';
    case 'yesterday': return 'Yesterday';
    case '7d': return 'Last 7 days';
    case '30d': return 'Last 30 days';
    case '90d': return 'Last 90 days';
    default: return 'Custom range';
  }
}

export type { AnalyticsSummary, DiscountCode, LiveVisitorsSnapshot };
