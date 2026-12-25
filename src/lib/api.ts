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

export interface StorefrontPayload {
  settings: StoreSettings;
  categories: Category[];
  banners: Banner[];
  products: Product[];
  heroProducts: Product[];
  dealSections: DealSection[];
  bestSellerIds: number[];
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
let staticMode = false;

export class StaticHostError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StaticHostError';
  }
}

export function apiUrl(path: string): string {
  if (!path.startsWith('/')) return path;
  return API_BASE ? `${API_BASE}${path}` : path;
}

export function isGitHubPagesWithoutApi(): boolean {
  if (typeof window === 'undefined' || API_BASE) return false;
  return window.location.hostname.endsWith('.github.io');
}

export function setStaticMode(enabled: boolean): void {
  staticMode = enabled;
}

export function isStaticMode(): boolean {
  return staticMode;
}

export function hasExternalApiBase(): boolean {
  return Boolean(API_BASE);
}

export async function apiFetch<T = any>(
  url: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const targetUrl = url.startsWith('/api/') ? apiUrl(url) : url;
  const res = await fetch(targetUrl, { ...options, headers });
  const text = await res.text();
  const contentType = res.headers.get('content-type') || '';
  let data: any = null;
  let parseFailed = false;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    parseFailed = true;
    data = { error: text || 'Unexpected server response.' };
  }
  if (!res.ok) {
    if (url.startsWith('/api/') && res.status === 404 && contentType.includes('text/html')) {
      throw new StaticHostError(
        'Backend API server is not connected. Showing static catalog preview on GitHub Pages.',
      );
    }
    throw new Error(
      typeof data?.error === 'string' && !data.error.trim().startsWith('<')
        ? data.error
        : `Request failed (${res.status})`,
    );
  }
  if (parseFailed || (url.startsWith('/api/') && contentType.includes('text/html'))) {
    throw new StaticHostError(
      'Backend API server is not connected. Showing static catalog preview.',
    );
  }
  return data as T;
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
  if (staticMode || isGitHubPagesWithoutApi()) return;
  const sessionId = getVisitorSessionId();
  fetch(apiUrl('/api/visitors/heartbeat'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId,
      page: payload.page,
      path: payload.path,
      productId: payload.productId ?? null,
      referrer: document.referrer || '',
      isNewPageView: Boolean(payload.isNewPageView),
    }),
    keepalive: true,
  }).catch(() => {});
}

export function sendVisitorEvent(
  eventType: 'add_to_cart' | 'checkout_open' | 'product_view' | 'page_view',
  path: string,
  productId?: number | null,
) {
  if (staticMode || isGitHubPagesWithoutApi()) return;
  const sessionId = getVisitorSessionId();
  fetch(apiUrl('/api/visitors/event'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId,
      eventType,
      path,
      productId: productId ?? null,
    }),
    keepalive: true,
  }).catch(() => {});
}

export function sendVisitorLeave() {
  if (staticMode || isGitHubPagesWithoutApi()) return;
  const sessionId = getVisitorSessionId();
  if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
    const blob = new Blob([JSON.stringify({ sessionId })], { type: 'application/json' });
    navigator.sendBeacon(apiUrl('/api/visitors/leave'), blob);
  }
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = (phone || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  const msg = encodeURIComponent(message || 'Hi, I need help with my order.');
  return `https://wa.me/${digits}?text=${msg}`;
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > 5 * 1024 * 1024) {
      return reject(new Error('Image must be 5 MB or smaller.'));
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadImageFile(file: File, token: string): Promise<string> {
  const dataUrl = await fileToDataUrl(file);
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
