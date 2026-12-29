import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Archive,
  ArrowLeft,
  BarChart3,
  Bell,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Flame,
  FolderOpen,
  Layers,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  Palette,
  Printer,
  RefreshCw,
  Settings,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Users,
  UserX,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { apiFetch, getAnalyticsLabel } from '../lib/api';
import { auth, db, googleProvider } from '../lib/firebase';
import { seedInitialStoreToFirebase } from '../lib/firebaseStore';
import { getCurrencyByCode } from '../shared/currencies';
import {
  formatAEDFull,
  getActiveCurrencyLabel,
  ORDER_STATUSES,
  setActiveCurrency,
  type AnalyticsSummary,
  type Banner,
  type BundleOffer,
  type Category,
  type Customer,
  type DealSection,
  type DiscountCode,
  type LiveVisitorsSnapshot,
  type Order,
  type OrderStatus,
  type Product,
  type StoreSettings,
} from '../shared/types';
import { AdminAbandonedCheckoutsPanel } from './AdminAbandonedCheckoutsPanel';
import { AdminDealsPanel } from './AdminDealsPanel';
import { AdminHomepagePanel } from './AdminHomepagePanel';
import { AdminPixelsPanel } from './AdminPixelsPanel';
import { AdminPwaInstallsPanel } from './AdminPwaInstallsPanel';
import { AdminReviewsPanel } from './AdminReviewsPanel';
import { AdminSalesPopupPanel } from './AdminSalesPopupPanel';
import { AdminThemesPanel } from './AdminThemesPanel';
import { PrintableInvoice } from './PrintableInvoice';
import {
  AdminBundlesPanel,
  AdminCollectionsPanel,
  AdminDiscountsPanel,
  AdminProductsPanel,
  AdminSettingsPanel,
} from './AdminCatalogPanels';

type AdminTab =
  | 'overview'
  | 'orders'
  | 'abandoned-checkouts'
  | 'products'
  | 'collections'
  | 'homepage'
  | 'sales-popup'
  | 'themes'
  | 'customers'
  | 'reviews'
  | 'discounts'
  | 'bundles'
  | 'deals'
  | 'analytics'
  | 'visitors'
  | 'app-installs'
  | 'pixels'
  | 'whatsapp'
  | 'settings';

const NAV_ITEMS: Array<{ id: AdminTab; label: string; icon: any }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'orders', label: 'Orders', icon: ShoppingCart },
  { id: 'abandoned-checkouts', label: 'Abandoned Checkouts', icon: UserX },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'collections', label: 'Categories', icon: FolderOpen },
  { id: 'homepage', label: 'Banners & Homepage', icon: Sparkles },
  { id: 'sales-popup', label: 'Sales Popup', icon: Bell },
  { id: 'themes', label: 'Themes (7 Colors)', icon: Palette },
  { id: 'discounts', label: 'Discounts', icon: Tag },
  { id: 'bundles', label: 'Bundles', icon: Layers },
  { id: 'deals', label: 'Deals', icon: Flame },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'reviews', label: 'Reviews', icon: Star },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'visitors', label: 'Live Visitors', icon: Activity },
  { id: 'app-installs', label: 'App Installs', icon: Smartphone },
  { id: 'pixels', label: 'Marketing Pixels', icon: Code2 },
  { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
  { id: 'settings', label: 'General Settings', icon: Settings },
];

const STATUS_BADGE: Record<string, string> = {
  Pending: 'bg-amber-100 text-amber-800',
  Confirmed: 'bg-blue-100 text-blue-800',
  Processing: 'bg-indigo-100 text-indigo-800',
  Shipped: 'bg-purple-100 text-purple-800',
  'Out for Delivery': 'bg-cyan-100 text-cyan-800',
  Delivered: 'bg-emerald-100 text-emerald-800',
  Cancelled: 'bg-red-100 text-red-700',
  Failed: 'bg-rose-100 text-rose-800',
};

interface AdminIdentity {
  id: number;
  email: string;
  name: string;
  role: string;
}

export function AdminDashboard({
  onBackToStore,
  onStorefrontUpdated,
}: {
  onBackToStore: () => void;
  onStorefrontUpdated: () => Promise<void>;
}) {
  // Keep token ONLY in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [admin, setAdmin] = useState<AdminIdentity | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [unauthorizedDomain, setUnauthorizedDomain] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Dashboard state
  const [tab, setTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; isError?: boolean } | null>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [discounts, setDiscounts] = useState<DiscountCode[]>([]);
  const [bundles, setBundles] = useState<BundleOffer[]>([]);
  const [dealSections, setDealSections] = useState<DealSection[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [visitors, setVisitors] = useState<LiveVisitorsSnapshot | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  // Filters
  const [analyticsRange, setAnalyticsRange] = useState('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [orderFrom, setOrderFrom] = useState('');
  const [orderTo, setOrderTo] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<number | null>(null);
  const [orderNoteDraft, setOrderNoteDraft] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const lowStockProducts = useMemo(
    () =>
      products
        .filter((p) => p.trackInventory && p.stockQty <= 5)
        .sort((a, b) => a.stockQty - b.stockQty),
    [products],
  );

  const toastTimer = useRef<number | null>(null);
  const notify = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3500);
  }, []);

  // Listen to Firebase Google Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      try {
        if (!user) {
          setToken(null);
          setAdmin(null);
          return;
        }
        if (!user.emailVerified) {
          await sendEmailVerification(user).catch(() => {});
          setAuthError('Your email is not verified yet. A verification link has been sent to your inbox — please click it, then sign in again.');
          setToken(null);
          setAdmin(null);
          await signOut(auth).catch(() => {});
          return;
        }
        let allowed = false;
        try {
          // Verified server-side by Firestore Security Rules (isAdmin())
          await getDocs(query(collection(db, 'orders'), limit(1)));
          allowed = true;
        } catch {
          allowed = false;
        }
        if (!allowed) {
          setAuthError('Access denied. Please sign in with the authorized store owner account.');
          setToken(null);
          setAdmin(null);
          await signOut(auth).catch(() => {});
          return;
        }
        setAuthError(null);
        setToken('firebase');
        setAdmin({
          id: 1,
          email: user.email || '',
          name: user.displayName || 'Store Owner',
          role: 'owner',
        });
      } finally {
        setAuthChecking(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const fetchAll = useCallback(async () => {
    if (!token) return;
    setLoadingData(true);
    try {
      const aParams = new URLSearchParams({ range: analyticsRange });
      if (analyticsRange === 'custom' && customFrom && customTo) {
        aParams.set('from', customFrom);
        aParams.set('to', customTo);
      }
      const oParams = new URLSearchParams();
      if (orderStatusFilter !== 'all') oParams.set('status', orderStatusFilter);
      if (orderSearch.trim()) oParams.set('q', orderSearch.trim());
      if (orderFrom) oParams.set('from', orderFrom);
      if (orderTo) oParams.set('to', orderTo);
      if (showArchived) oParams.set('archived', '1');

      const results = await Promise.allSettled([
        apiFetch<{ orders: Order[] }>(`/api/admin/orders?${oParams.toString()}`, {}, token),
        apiFetch<{ products: Product[] }>('/api/admin/products', {}, token),
        apiFetch<{ categories: Category[] }>('/api/admin/categories', {}, token),
        apiFetch<{ customers: Customer[] }>(`/api/admin/customers${customerSearch ? `?q=${encodeURIComponent(customerSearch)}` : ''}`, {}, token),
        apiFetch<{ discounts: DiscountCode[] }>('/api/admin/discounts', {}, token),
        apiFetch<{ bundles: BundleOffer[] }>('/api/admin/bundles', {}, token),
        apiFetch<{ dealSections: DealSection[] }>('/api/admin/deals', {}, token),
        apiFetch<{ settings: StoreSettings; banners: Banner[] }>('/api/admin/settings', {}, token),
        apiFetch<{ analytics: AnalyticsSummary }>(`/api/admin/analytics?${aParams.toString()}`, {}, token),
        apiFetch<{ visitors: LiveVisitorsSnapshot }>('/api/admin/visitors', {}, token),
      ]);
      const [oRes, pRes, cRes, cuRes, dRes, bRes, dsRes, sRes, aRes, vRes] = results;
      const failures: string[] = [];

      if (oRes.status === 'fulfilled') setOrders(oRes.value.orders);
      else failures.push('orders');
      if (pRes.status === 'fulfilled') setProducts(pRes.value.products);
      else failures.push('products');
      if (cRes.status === 'fulfilled') setCategories(cRes.value.categories);
      else failures.push('categories');
      if (cuRes.status === 'fulfilled') setCustomers(cuRes.value.customers);
      else failures.push('customers');
      if (dRes.status === 'fulfilled') setDiscounts(dRes.value.discounts);
      else failures.push('discounts');
      if (bRes.status === 'fulfilled') setBundles(bRes.value.bundles);
      else failures.push('bundles');
      if (dsRes.status === 'fulfilled') setDealSections(dsRes.value.dealSections);
      else failures.push('deals');
      if (sRes.status === 'fulfilled') {
        setSettings(sRes.value.settings);
        const currMeta = getCurrencyByCode(sRes.value.settings.currency);
        setActiveCurrency(sRes.value.settings.currencyLabel || currMeta.label, currMeta.decimals, currMeta.code);
        setBanners(sRes.value.banners);
      } else {
        failures.push('settings');
      }
      if (aRes.status === 'fulfilled') setAnalytics(aRes.value.analytics);
      else failures.push('analytics');
      if (vRes.status === 'fulfilled') setVisitors(vRes.value.visitors);
      else failures.push('visitors');

      if (failures.length > 0) {
        notify(`Could not refresh: ${failures.join(', ')}.`, true);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not load dashboard data', true);
    } finally {
      setLoadingData(false);
    }
  }, [token, analyticsRange, customFrom, customTo, orderStatusFilter, orderSearch, orderFrom, orderTo, showArchived, customerSearch, notify]);

  useEffect(() => {
    if (token) {
      fetchAll();
    }
  }, [token, fetchAll]);

  const handleChanged = async () => {
    await fetchAll();
    await onStorefrontUpdated();
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    setUnauthorizedDomain(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'auth/unauthorized-domain' || msg.includes('auth/unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setUnauthorizedDomain(host);
        setAuthError(
          `Domain "${host}" is not authorized in Firebase yet. Add it in Firebase Console → Authentication → Settings → Authorized domains.`,
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Browser blocked the Google sign-in popup. Please allow popups for this site and try again.');
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Google sign-in window was closed before completing. Please try again.');
      } else if (code === 'auth/network-request-failed') {
        setAuthError('Network error while connecting to Google Sign-In. Please check your internet connection.');
      } else if (code === 'auth/account-exists-with-different-credential') {
        setAuthError('This email is already registered with a different sign-in method.');
      } else if (code === 'auth/user-disabled') {
        setAuthError('This account has been disabled in Firebase Authentication.');
      } else {
        setAuthError(msg || 'Google sign-in cancelled or failed.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = loginEmail.trim();
    const password = loginPassword;
    if (!email || !password) {
      setAuthError('Please enter both email and password.');
      return;
    }
    setAuthBusy(true);
    setAuthError(null);
    setUnauthorizedDomain(null);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      setLoginPassword('');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Email/Password sign-in is not enabled in Firebase yet. Enable it in Firebase Console → Authentication → Sign-in method → Email/Password.',
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-email'
      ) {
        setAuthError('Invalid email or password.');
      } else if (code === 'auth/too-many-requests') {
        setAuthError('Too many failed attempts. Please wait a moment and try again.');
      } else if (code === 'auth/network-request-failed') {
        setAuthError('Network error while signing in. Please check your internet connection.');
      } else if (code === 'auth/user-disabled') {
        setAuthError('This account has been disabled in Firebase Authentication.');
      } else {
        setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth).catch(() => {});
    setToken(null);
    setAdmin(null);
  };

  const handleSeedStore = async () => {
    setSeeding(true);
    try {
      await seedInitialStoreToFirebase();
      notify('Store data initialized in Firebase Firestore!');
      await handleChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not initialize store data.', true);
    } finally {
      setSeeding(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const header = ['Order Number', 'Date', 'Customer', 'Phone', 'Address', 'Status', `Total (${getActiveCurrencyLabel()})`, 'Coupon', 'Items'].join(',');
      const rows = orders.map((o) =>
        [
          o.orderNumber,
          o.createdAt,
          o.customerName,
          o.customerPhone,
          o.deliveryAddress,
          o.status,
          (o.totalFils / 100).toFixed(2),
          o.couponCode || '',
          o.items.map((it) => `${it.quantity}x ${it.productTitle}`).join(' | '),
        ]
          .map(esc)
          .join(','),
      );
      const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'mart-dubai-orders.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify('Orders exported to CSV.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export failed', true);
    }
  };

  const updateOrderStatus = async (orderId: number, status: OrderStatus) => {
    if (!token) return;
    try {
      const res = await apiFetch<{ order: Order }>(
        `/api/admin/orders/${orderId}/status`,
        { method: 'PATCH', body: JSON.stringify({ status, note: `Updated to ${status}` }) },
        token,
      );
      setSelectedOrder(res.order);
      notify(`Order updated to ${status}.`);
      await fetchAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update status', true);
    }
  };

  const saveOrderNote = async () => {
    if (!token || !selectedOrder) return;
    try {
      const res = await apiFetch<{ order: Order }>(
        `/api/admin/orders/${selectedOrder.id}/notes`,
        { method: 'PATCH', body: JSON.stringify({ notes: orderNoteDraft }) },
        token,
      );
      setSelectedOrder(res.order);
      notify('Internal note saved.');
      await fetchAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save note', true);
    }
  };

  const archiveOrder = async (orderId: number, archived: boolean) => {
    if (!token) return;
    try {
      await apiFetch(
        `/api/admin/orders/${orderId}/archive`,
        { method: 'PATCH', body: JSON.stringify({ archived }) },
        token,
      );
      setSelectedOrder(null);
      notify(archived ? 'Order archived.' : 'Order restored.');
      await fetchAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Archive failed', true);
    }
  };

  const deleteOrder = async (o: Order) => {
    if (!token) return;
    try {
      await apiFetch(`/api/admin/orders/${o.id}`, { method: 'DELETE' }, token);
      setSelectedOrder(null);
      setConfirmDeleteOrderId(null);
      notify('Order deleted.');
      await fetchAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed', true);
    }
  };

  const openCustomerDetail = async (id: number) => {
    if (!token) return;
    try {
      const res = await apiFetch<{ customer: Customer }>(`/api/admin/customers/${id}`, {}, token);
      setSelectedCustomer(res.customer);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not load customer', true);
    }
  };

  const pendingBadge = useMemo(() => orders.filter((o) => o.status === 'Pending').length, [orders]);

  // Auth loading screen
  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6f6f7] text-slate-600">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  // Firebase Google Admin Sign-In screen
  if (!token || !admin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#f6f6f7] p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <button
            type="button"
            onClick={onBackToStore}
            className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to storefront
          </button>
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#1D4ED8]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Store Admin Sign In</h1>
          <p className="mt-1 text-sm text-slate-500">
            Sign in with your authorized email and password or Google account to manage products, orders, Hero banner, and settings.
          </p>

          {authError && (
            <div className="mt-4 space-y-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-800">
              <p className="font-semibold">{authError}</p>
              {unauthorizedDomain && (
                <div className="space-y-2 rounded-md border border-red-200/80 bg-white p-2.5 text-slate-700">
                  <div className="flex items-center justify-between gap-2">
                    <code className="truncate font-mono text-[11px] font-bold text-slate-900">
                      {unauthorizedDomain}
                    </code>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(unauthorizedDomain);
                          setCopiedDomain(true);
                          window.setTimeout(() => setCopiedDomain(false), 1800);
                        } catch {
                          // ignore clipboard errors
                        }
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {copiedDomain ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                      {copiedDomain ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-600">
                    Add <strong>{unauthorizedDomain}</strong> (and <strong>www.{unauthorizedDomain.replace(/^www\./, '')}</strong>) in Firebase Console, then click <strong>Sign in with Google</strong> again.
                  </p>
                  <a
                    href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-[#1D4ED8] hover:underline"
                  >
                    Open Firebase Authorized Domains
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handlePasswordSignIn} className="mt-5 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="admin-email">
                Email
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="username"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Enter admin email"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="admin-password">
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter password"
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 pr-14 text-sm text-slate-900 outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={authBusy}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] text-sm font-semibold text-white transition hover:bg-[#1E40AF] disabled:opacity-50"
            >
              {authBusy && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign in with Password
            </button>
          </form>

          <div className="my-4 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />
            or
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={authBusy}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-50"
          >
            {authBusy && <Loader2 className="h-4 w-4 animate-spin" />}
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  const revenueChartData = (analytics?.revenueSeries || []).map((pt) => ({
    date: pt.date.slice(5),
    AED: Number((pt.salesFils / 100).toFixed(2)),
    orders: pt.orders,
  }));

  return (
    <div className="flex min-h-screen bg-[#f6f6f7] text-slate-900">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/45 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Shopify-inspired Dark Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-[#1a1a1a] text-slate-200 transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <div>
            <div className="font-logo text-lg text-white">MART DUBAI Admin</div>
            <div className="text-[11px] text-slate-400">UAE COD Store</div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded p-1 text-slate-400 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-[#FFC107] text-[#000000]'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'orders' && pendingBadge > 0 && (
                  <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                    {pendingBadge}
                  </span>
                )}
                {item.id === 'visitors' && (
                  <span className="tabular-nums text-[11px] font-bold text-emerald-400">
                    {visitors?.activeCount ?? 0}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="space-y-1 border-t border-white/10 p-3">
          <button
            type="button"
            onClick={onBackToStore}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-white/8 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            View Storefront
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-red-500/20 hover:text-red-200"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-semibold text-slate-900">
              {NAV_ITEMS.find((n) => n.id === tab)?.label}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={fetchAll}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <span className="hidden text-xs font-medium text-slate-500 sm:inline">{admin.email}</span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">
          {products.length === 0 && !loadingData && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950">
              <div>
                <p className="font-bold">Firebase database is empty</p>
                <p className="text-xs text-blue-800">
                  Click once to save your initial 5 products, 3 categories, Hero banner, banners, deals, and store settings into Firestore.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSeedStore}
                disabled={seeding}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-bold text-white hover:bg-[#1E40AF] disabled:opacity-50"
              >
                {seeding && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Initialize Store Data
              </button>
            </div>
          )}
          {/* 1. OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  { label: 'Total Sales (30d)', value: formatAEDFull(analytics?.totalSalesFils || 0) },
                  { label: 'Total Orders', value: String(analytics?.totalOrders || 0) },
                  { label: 'Pending Orders', value: String(analytics?.pendingOrders || 0) },
                  { label: 'Live Visitors Now', value: String(visitors?.activeCount || 0) },
                ].map((kpi) => (
                  <div key={kpi.label} className="min-w-0 rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4">
                    <div className="truncate text-[11px] font-medium text-slate-500 sm:text-xs">{kpi.label}</div>
                    <div className="mt-1.5 truncate tabular-nums text-lg font-bold text-slate-900 sm:text-2xl">{kpi.value}</div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-8">
                  <h3 className="mb-4 text-sm font-bold text-slate-900">Revenue Over Time ({getActiveCurrencyLabel()})</h3>
                  {revenueChartData.length === 0 ? (
                    <div className="flex h-60 items-center justify-center text-sm text-slate-400">
                      No orders recorded in this period yet. Real sales appear here automatically.
                    </div>
                  ) : (
                    <div className="h-64 w-full min-w-0">
                      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                        <AreaChart data={revenueChartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                          <YAxis tick={{ fontSize: 12 }} />
                          <Tooltip />
                          <Area type="monotone" dataKey="AED" stroke="#008060" fill="#008060" fillOpacity={0.14} strokeWidth={2} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">Recent Orders</h3>
                    <button type="button" onClick={() => setTab('orders')} className="text-xs font-semibold text-[#008060] hover:underline">
                      View all
                    </button>
                  </div>
                  <div className="space-y-3">
                    {orders.slice(0, 6).map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => {
                          setSelectedOrder(o);
                          setOrderNoteDraft(o.notes || '');
                          setTab('orders');
                        }}
                        className="flex w-full items-center justify-between rounded-lg border border-slate-100 p-2.5 text-left hover:bg-slate-50"
                      >
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-bold text-slate-900">{o.orderNumber}</div>
                          <div className="truncate text-xs text-slate-500">{o.customerName}</div>
                        </div>
                        <div className="text-right">
                          <div className="tabular-nums text-xs font-bold">{formatAEDFull(o.totalFils)}</div>
                          <span className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${STATUS_BADGE[o.status]}`}>
                            {o.status}
                          </span>
                        </div>
                      </button>
                    ))}
                    {orders.length === 0 && <p className="py-6 text-center text-xs text-slate-400">No orders yet.</p>}
                  </div>
                </div>
              </div>

              {/* Low-Stock Alert Card */}
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                        lowStockProducts.length > 0
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      <AlertTriangle className="h-4 w-4" />
                    </span>
                    <h3 className="text-sm font-bold text-slate-900">
                      Low Stock Alerts ({lowStockProducts.length})
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('products')}
                    className="text-xs font-semibold text-[#008060] hover:underline"
                  >
                    Manage Stock
                  </button>
                </div>
                {lowStockProducts.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    All tracked products have healthy stock levels (more than 5 units).
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {lowStockProducts.slice(0, 6).map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-slate-900">{p.title}</div>
                          <div className="text-[11px] font-semibold text-amber-800">
                            {p.stockQty === 0 ? 'Out of stock' : `Only ${p.stockQty} left`}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTab('products')}
                          className="shrink-0 rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Edit
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. ORDERS */}
          {tab === 'orders' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Orders</h2>
                  <p className="text-sm text-slate-500">Manage Cash on Delivery orders, statuses, notes, and CSV exports.</p>
                </div>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
                <input
                  type="search"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search order #, name, phone, address..."
                  className="h-9 min-w-[200px] flex-1 rounded-lg border border-slate-300 px-3 text-sm"
                />
                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value)}
                  className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs font-medium"
                >
                  <option value="all">All statuses</option>
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <input type="date" value={orderFrom} onChange={(e) => setOrderFrom(e.target.value)} className="h-9 rounded-lg border border-slate-300 px-2 text-xs" />
                <input type="date" value={orderTo} onChange={(e) => setOrderTo(e.target.value)} className="h-9 rounded-lg border border-slate-300 px-2 text-xs" />
                <label className="inline-flex items-center gap-1.5 px-2 text-xs font-semibold text-slate-600">
                  <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
                  Archived
                </label>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Order</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Total ({getActiveCurrencyLabel()})</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">View</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono font-bold text-slate-900">{o.orderNumber}</td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{o.customerName}</div>
                          <div className="text-xs text-slate-500">{o.customerPhone}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{new Date(o.createdAt).toLocaleString('en-AE')}</td>
                        <td className="px-4 py-3 tabular-nums font-bold text-slate-900">{formatAEDFull(o.totalFils)}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-block rounded px-2 py-0.5 text-xs font-bold ${STATUS_BADGE[o.status]}`}>{o.status}</span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedOrder(o);
                              setOrderNoteDraft(o.notes || '');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100"
                          >
                            <Eye className="h-3.5 w-3.5" /> Open
                          </button>
                        </td>
                      </tr>
                    ))}
                    {orders.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-400">
                          No orders match your filters yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Order Detail Modal */}
              {selectedOrder && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
                  <div className="flex max-h-[90svh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
                    <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                      <div>
                        <h3 className="font-mono text-lg font-bold">{selectedOrder.orderNumber}</h3>
                        <p className="text-xs text-slate-500">{new Date(selectedOrder.createdAt).toLocaleString('en-AE')} · {selectedOrder.paymentMethod}</p>
                      </div>
                      <button type="button" onClick={() => setSelectedOrder(null)} className="rounded-lg p-1.5 hover:bg-slate-100">
                        <X className="h-5 w-5" />
                      </button>
                    </div>
                    <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="rounded-xl bg-slate-50 p-3.5">
                          <div className="text-xs font-bold uppercase text-slate-500">Customer</div>
                          <div className="mt-1 font-bold">{selectedOrder.customerName}</div>
                          <div className="text-xs text-slate-600">{selectedOrder.customerPhone}</div>
                          <div className="mt-1 text-xs text-slate-600">{selectedOrder.deliveryAddress}</div>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-3.5">
                          <label className="text-xs font-bold uppercase text-slate-500">Update Status</label>
                          <select
                            value={selectedOrder.status}
                            onChange={(e) => updateOrderStatus(selectedOrder.id, e.target.value as OrderStatus)}
                            className="mt-2 h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-semibold"
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <button type="button" onClick={() => updateOrderStatus(selectedOrder.id, 'Confirmed')} className="rounded bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white">Confirm</button>
                            <button type="button" onClick={() => updateOrderStatus(selectedOrder.id, 'Delivered')} className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white">Mark Delivered</button>
                            <button type="button" onClick={() => updateOrderStatus(selectedOrder.id, 'Cancelled')} className="rounded bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white">Cancel</button>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200 p-4">
                        <div className="mb-2 text-xs font-bold uppercase text-slate-500">Items</div>
                        <div className="space-y-2">
                          {selectedOrder.items.map((it) => (
                            <div key={it.id} className="flex items-center justify-between text-sm">
                              <span>
                                <strong>{it.quantity}×</strong> {it.productTitle}
                                {it.bundleLabel ? ` (${it.bundleLabel})` : ''}
                              </span>
                              <span className="tabular-nums font-semibold">{formatAEDFull(it.lineTotalFils)}</span>
                            </div>
                          ))}
                          {selectedOrder.discountFils > 0 && (
                            <div className="flex justify-between text-emerald-700">
                              <span>Discount ({selectedOrder.couponCode})</span>
                              <span className="tabular-nums font-semibold">-{formatAEDFull(selectedOrder.discountFils)}</span>
                            </div>
                          )}
                          <div className="flex justify-between border-t border-slate-200 pt-2 font-bold">
                            <span>Total ({getActiveCurrencyLabel()})</span>
                            <span className="tabular-nums">{formatAEDFull(selectedOrder.totalFils)}</span>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Internal Note</label>
                        <textarea
                          rows={2}
                          value={orderNoteDraft}
                          onChange={(e) => setOrderNoteDraft(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 p-2.5 text-sm"
                        />
                        <button type="button" onClick={saveOrderNote} className="mt-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white">
                          Save note
                        </button>
                      </div>

                      {selectedOrder.history && selectedOrder.history.length > 0 && (
                        <div>
                          <div className="mb-2 text-xs font-bold uppercase text-slate-500">Status History</div>
                          <div className="space-y-1.5 text-xs">
                            {selectedOrder.history.map((h) => (
                              <div key={h.id} className="flex justify-between rounded bg-slate-50 px-3 py-1.5">
                                <span><strong>{h.toStatus}</strong> {h.note ? `· ${h.note}` : ''}</span>
                                <span className="text-slate-500">{new Date(h.createdAt).toLocaleString('en-AE')}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-5 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setInvoiceOrder(selectedOrder)}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Print Invoice / Slip
                        </button>
                        <button
                          type="button"
                          onClick={() => archiveOrder(selectedOrder.id, !selectedOrder.isArchived)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
                        >
                          <Archive className="h-3.5 w-3.5" />
                          {selectedOrder.isArchived ? 'Restore' : 'Archive'}
                        </button>
                        {confirmDeleteOrderId === selectedOrder.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => deleteOrder(selectedOrder)}
                              className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteOrderId(null)}
                              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOrderId(selectedOrder.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedOrder(null);
                          setConfirmDeleteOrderId(null);
                        }}
                        className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. PRODUCTS */}
          {tab === 'products' && (
            <AdminProductsPanel products={products} categories={categories} token={token} onChanged={handleChanged} notify={notify} />
          )}

          {/* 4. COLLECTIONS */}
          {tab === 'collections' && (
            <AdminCollectionsPanel categories={categories} token={token} onChanged={handleChanged} notify={notify} />
          )}

          {/* 5. CUSTOMERS */}
          {tab === 'customers' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Customers</h2>
                <p className="text-sm text-slate-500">Returning buyers are automatically linked using their UAE phone number.</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white">
                <div className="border-b border-slate-200 p-3">
                  <input
                    type="search"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search customer name, phone, or address..."
                    className="h-9 w-full max-w-sm rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Phone</th>
                        <th className="px-4 py-3">Orders</th>
                        <th className="px-4 py-3">Total Spent</th>
                        <th className="px-4 py-3">Last Order</th>
                        <th className="px-4 py-3 text-right">History</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {customers.map((c) => (
                        <tr key={c.id}>
                          <td className="px-4 py-3">
                            <span className="font-semibold text-slate-900">{c.fullName}</span>
                            {c.isReturning && (
                              <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">Returning</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-slate-600">{c.phone}</td>
                          <td className="px-4 py-3 tabular-nums">{c.totalOrders}</td>
                          <td className="px-4 py-3 tabular-nums font-semibold">{formatAEDFull(c.totalSpentFils)}</td>
                          <td className="px-4 py-3 text-xs text-slate-500">{c.lastOrderAt ? new Date(c.lastOrderAt).toLocaleDateString('en-AE') : '—'}</td>
                          <td className="px-4 py-3 text-right">
                            <button type="button" onClick={() => openCustomerDetail(c.id)} className="text-xs font-semibold text-[#008060] hover:underline">
                              View orders
                            </button>
                          </td>
                        </tr>
                      ))}
                      {customers.length === 0 && (
                        <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-400">No customers yet.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
              {selectedCustomer && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                  <div className="max-h-[85svh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
                    <div className="flex items-center justify-between border-b pb-3">
                      <div>
                        <h3 className="text-lg font-bold">{selectedCustomer.fullName}</h3>
                        <p className="text-xs text-slate-500">{selectedCustomer.phone} · {selectedCustomer.address}</p>
                      </div>
                      <button type="button" onClick={() => setSelectedCustomer(null)}><X className="h-5 w-5" /></button>
                    </div>
                    <div className="mt-4 space-y-2">
                      {(selectedCustomer.orders || []).map((o) => (
                        <div key={o.id} className="flex items-center justify-between rounded-lg bg-slate-50 p-3 text-sm">
                          <div>
                            <div className="font-mono font-bold">{o.orderNumber}</div>
                            <div className="text-xs text-slate-500">{new Date(o.createdAt).toLocaleString('en-AE')}</div>
                          </div>
                          <div className="text-right">
                            <div className="tabular-nums font-bold">{formatAEDFull(o.totalFils)}</div>
                            <div className="text-xs">{o.status}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 6. DISCOUNTS */}
          {tab === 'discounts' && (
            <AdminDiscountsPanel discounts={discounts} products={products} categories={categories} token={token} onChanged={handleChanged} notify={notify} />
          )}

          {/* 7. BUNDLES */}
          {tab === 'bundles' && (
            <AdminBundlesPanel products={products} bundles={bundles} token={token} onChanged={handleChanged} notify={notify} />
          )}

          {/* 8. DEALS */}
          {tab === 'deals' && (
            <AdminDealsPanel dealSections={dealSections} products={products} token={token} onChanged={handleChanged} notify={notify} />
          )}

          {/* 9. ANALYTICS */}
          {tab === 'analytics' && analytics && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Analytics</h2>
                  <p className="text-sm text-slate-500">Live reports computed strictly from real database orders &amp; sessions ({getAnalyticsLabel(analyticsRange)}).</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { id: 'today', label: 'Today' },
                    { id: 'yesterday', label: 'Yesterday' },
                    { id: '7d', label: '7d' },
                    { id: '30d', label: '30d' },
                    { id: '90d', label: '90d' },
                    { id: 'custom', label: 'Custom' },
                  ].map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setAnalyticsRange(r.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${analyticsRange === r.id ? 'bg-slate-900 text-white' : 'border border-slate-300 bg-white text-slate-700'}`}
                    >
                      {r.label}
                    </button>
                  ))}
                  {analyticsRange === 'custom' && (
                    <div className="flex gap-1.5">
                      <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="h-8 rounded border px-2 text-xs" />
                      <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="h-8 rounded border px-2 text-xs" />
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  { label: 'Total Sales', val: formatAEDFull(analytics.totalSalesFils) },
                  { label: 'Total Orders', val: analytics.totalOrders },
                  { label: 'Customers', val: analytics.totalCustomers },
                  { label: 'Avg Order Value', val: formatAEDFull(analytics.averageOrderValueFils) },
                  { label: 'Conversion Rate', val: `${analytics.conversionRate}%` },
                  { label: 'Products Sold', val: analytics.totalProductsSold },
                  { label: 'Delivered Orders', val: analytics.deliveredOrders },
                  { label: 'Cancelled Orders', val: analytics.cancelledOrders },
                ].map((m) => (
                  <div key={m.label} className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-xs font-medium text-slate-500">{m.label}</div>
                    <div className="mt-1 tabular-nums text-xl font-bold text-slate-900">{m.val}</div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <h3 className="mb-3 text-sm font-bold text-slate-900">Best-Selling Products</h3>
                  {analytics.bestSellingProducts.length === 0 ? (
                    <p className="py-10 text-center text-xs text-slate-400">No product sales in this period.</p>
                  ) : (
                    <div className="h-60 w-full min-w-0">
                      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                        <BarChart data={analytics.bestSellingProducts.map((b) => ({ name: b.title.slice(0, 14), AED: Number((b.revenueFils / 100).toFixed(2)) }))}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="AED" fill="#008060" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <h3 className="mb-3 text-sm font-bold text-slate-900">Top Collections</h3>
                  {analytics.topCategories.length === 0 ? (
                    <p className="py-10 text-center text-xs text-slate-400">No collection sales in this period.</p>
                  ) : (
                    <div className="space-y-3">
                      {analytics.topCategories.map((c) => (
                        <div key={c.category} className="flex items-center justify-between border-b border-slate-100 pb-2 text-sm">
                          <span className="font-semibold">{c.category}</span>
                          <span className="tabular-nums text-slate-600">{c.units} sold · <strong>{formatAEDFull(c.revenueFils)}</strong></span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 9. LIVE VISITORS */}
          {tab === 'visitors' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Live Visitors</h2>
                <p className="text-sm text-slate-500">First-party real-time activity updated automatically via live Firestore sync.</p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="text-xs font-medium text-slate-500">Active Visitors Right Now</div>
                  <div className="mt-1 tabular-nums text-3xl font-bold text-[#008060]">{visitors?.activeCount ?? 0}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="text-xs font-medium text-slate-500">On Homepage</div>
                  <div className="mt-1 tabular-nums text-3xl font-bold text-slate-900">{visitors?.homepageCount ?? 0}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="text-xs font-medium text-slate-500">On Product Pages</div>
                  <div className="mt-1 tabular-nums text-3xl font-bold text-slate-900">{visitors?.productPageCount ?? 0}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white lg:col-span-8">
                  <div className="border-b border-slate-200 px-4 py-3 text-sm font-bold text-slate-900">Active Sessions</div>
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5">Session</th>
                        <th className="px-4 py-2.5">Current Page</th>
                        <th className="px-4 py-2.5">Source</th>
                        <th className="px-4 py-2.5">Device</th>
                        <th className="px-4 py-2.5">Country</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(visitors?.activeSessions || []).map((s) => (
                        <tr key={s.sessionId}>
                          <td className="px-4 py-2.5 font-mono text-slate-600">{s.sessionId}</td>
                          <td className="px-4 py-2.5 font-semibold text-slate-900">{s.productTitle || s.currentPage}</td>
                          <td className="px-4 py-2.5">{s.trafficSource}</td>
                          <td className="px-4 py-2.5">{s.deviceType}</td>
                          <td className="px-4 py-2.5">{s.country}</td>
                        </tr>
                      ))}
                      {(visitors?.activeSessions || []).length === 0 && (
                        <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">No active visitor sessions right now.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4">
                  <h3 className="mb-3 text-sm font-bold text-slate-900">Most Viewed Products</h3>
                  <div className="space-y-2.5">
                    {(visitors?.mostViewedProducts || []).map((mv) => (
                      <div key={mv.productId} className="flex items-center justify-between text-xs">
                        <span className="truncate pr-2 font-semibold text-slate-800">{mv.title}</span>
                        <span className="shrink-0 tabular-nums text-slate-500">{mv.views} views ({mv.activeNow} now)</span>
                      </div>
                    ))}
                    {(visitors?.mostViewedProducts || []).length === 0 && (
                      <p className="py-6 text-center text-xs text-slate-400">No product views recorded yet.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* HOMEPAGE MANAGER (2 Featured, 3 Banners, Why Us, Story, Journey, Newsletter) */}
          {tab === 'homepage' && settings && (
            <AdminHomepagePanel
              settings={settings}
              banners={banners}
              products={products}
              token={token}
              onChanged={handleChanged}
              notify={notify}
            />
          )}

          {/* SALES ACTIVITY POPUP */}
          {tab === 'sales-popup' && settings && (
            <AdminSalesPopupPanel
              settings={settings}
              products={products}
              token={token}
              onChanged={handleChanged}
              notify={notify}
            />
          )}

          {/* 4 FULL-SITE COLOR THEMES */}
          {tab === 'themes' && settings && (
            <AdminThemesPanel
              settings={settings}
              token={token}
              onChanged={handleChanged}
              onPreviewStore={onBackToStore}
              notify={notify}
            />
          )}

          {/* 11. MARKETING PIXELS */}
          {tab === 'pixels' && settings && (
            <AdminPixelsPanel settings={settings} token={token} onChanged={handleChanged} notify={notify} />
          )}

          {/* 11.5 WHATSAPP SETTINGS */}
          {tab === 'whatsapp' && settings && (
            <AdminSettingsPanel mode="whatsapp" settings={settings} token={token} onChanged={handleChanged} notify={notify} />
          )}

          {/* 12. GENERAL SETTINGS */}
          {tab === 'settings' && settings && (
            <AdminSettingsPanel mode="general" settings={settings} token={token} onChanged={handleChanged} notify={notify} />
          )}

          {/* CUSTOMER REVIEWS MODERATION */}
          {tab === 'reviews' && (
            <AdminReviewsPanel token={token} notify={notify} />
          )}

          {/* ABANDONED / INCOMPLETE CHECKOUT LEADS */}
          {tab === 'abandoned-checkouts' && (
            <AdminAbandonedCheckoutsPanel token={token} notify={notify} />
          )}

          {/* PWA APP INSTALLS & EXIT-PAGE ANALYTICS */}
          {tab === 'app-installs' && (
            <AdminPwaInstallsPanel token={token} notify={notify} />
          )}
        </main>
      </div>

      {/* Printable Invoice Modal */}
      {invoiceOrder && (
        <PrintableInvoice
          order={invoiceOrder}
          settings={settings}
          onClose={() => setInvoiceOrder(null)}
        />
      )}

      {/* Admin toast */}
      {toast && (
        <div
          className={`fixed bottom-4 left-4 right-4 z-[60] rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-sm ${
            toast.isError ? 'bg-red-600' : 'bg-slate-900'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
