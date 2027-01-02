import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Package,
  ShoppingBag,
  Smartphone,
  Tag,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { computeCouponAnalytics } from '../shared/comebackCoupon';
import {
  formatAEDFull,
  getActiveCurrencyLabel,
  type AnalyticsSummary,
  type DiscountCode,
  type LiveVisitorsSnapshot,
  type Order,
  type Product,
} from '../shared/types';

type NavTarget =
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

interface AdminOverviewV15Props {
  adminEmail: string;
  analytics: AnalyticsSummary | null;
  orders: Order[];
  products: Product[];
  discounts?: DiscountCode[];
  visitors: LiveVisitorsSnapshot | null;
  lowStockProducts: Product[];
  pendingBadge: number;
  revenueChartData: Array<{ date: string; AED: number; orders: number }>;
  onNavigate: (tab: NavTarget) => void;
  onSelectOrder: (order: Order) => void;
  onBackToStore: () => void;
}

const STATUS_BADGE: Record<string, string> = {
  Pending: 'bg-amber-50 text-amber-800 border border-amber-200/80',
  Confirmed: 'bg-sky-50 text-sky-800 border border-sky-200/80',
  Processing: 'bg-indigo-50 text-indigo-800 border border-indigo-200/80',
  Shipped: 'bg-violet-50 text-violet-800 border border-violet-200/80',
  'Out for Delivery': 'bg-cyan-50 text-cyan-800 border border-cyan-200/80',
  Delivered: 'bg-emerald-50 text-emerald-800 border border-emerald-200/80',
  Cancelled: 'bg-rose-50 text-rose-800 border border-rose-200/80',
  Failed: 'bg-rose-50 text-rose-800 border border-rose-200/80',
};

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getRelativeTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 86400 * 7) return `${Math.floor(diffSec / 86400)}d ago`;
  return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AdminOverviewV15({
  adminEmail,
  analytics,
  orders,
  products,
  discounts = [],
  visitors,
  lowStockProducts,
  pendingBadge,
  revenueChartData,
  onNavigate,
  onSelectOrder,
  onBackToStore,
}: AdminOverviewV15Props) {
  const couponStats = useMemo(() => computeCouponAnalytics(orders, discounts), [orders, discounts]);
  const [chartMetric, setChartMetric] = useState<'AED' | 'orders'>('AED');
  const [fulfilmentView, setFulfilmentView] = useState<'all' | 'active' | 'delivered'>('all');
  const [activityFilter, setActivityFilter] = useState<'all' | 'orders' | 'stock'>('all');
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDateKey, setSelectedDateKey] = useState(() => toDateKey(new Date()));

  const currencyLabel = getActiveCurrencyLabel();
  const totalSalesFils = analytics?.totalSalesFils ?? 0;
  const totalOrdersCount = Math.max(analytics?.totalOrders ?? 0, orders.length);
  const avgOrderFils =
    analytics?.averageOrderValueFils && analytics.averageOrderValueFils > 0
      ? analytics.averageOrderValueFils
      : totalOrdersCount > 0
        ? Math.round(totalSalesFils / totalOrdersCount)
        : 0;
  const conversionRate = analytics?.conversionRate ?? 0;

  // Fulfilment breakdown from real orders
  const fulfilmentStats = useMemo(() => {
    const delivered = orders.filter((o) => o.status === 'Delivered').length;
    const shipped = orders.filter((o) => o.status === 'Shipped' || o.status === 'Out for Delivery').length;
    const pending = orders.filter(
      (o) => o.status === 'Pending' || o.status === 'Confirmed' || o.status === 'Processing',
    ).length;
    const cancelled = orders.filter((o) => o.status === 'Cancelled' || o.status === 'Failed').length;
    const total = orders.length;
    const completed = delivered + shipped;
    const rate = total > 0 ? Math.round((completed / total) * 100) : 0;
    const deliveredRate = total > 0 ? Math.round((delivered / total) * 100) : 0;
    return { delivered, shipped, pending, cancelled, total, completed, rate, deliveredRate };
  }, [orders]);

  // Delivered revenue ratio for slim Revenue progress bar
  const deliveredRevenueFils = useMemo(
    () => orders.filter((o) => o.status === 'Delivered').reduce((sum, o) => sum + (o.totalFils || 0), 0),
    [orders],
  );
  const revenueSharePct =
    totalSalesFils > 0 ? Math.min(100, Math.round((deliveredRevenueFils / totalSalesFils) * 100)) : 0;

  // Chart data (peak bar highlighted in obsidian dark ink, others gold)
  const peakChartValue = useMemo(() => {
    return revenueChartData.reduce((max, d) => Math.max(max, d[chartMetric]), 0);
  }, [revenueChartData, chartMetric]);

  const activeChartPoints = revenueChartData.slice(-10);

  // Calendar week strip computed from real dates + weekOffset
  const calendarWeek = useMemo(() => {
    const today = new Date();
    const dayOfWeek = today.getDay(); // 0=Sun..6=Sat
    const mondayShift = (dayOfWeek + 6) % 7;
    const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - mondayShift + weekOffset * 7);

    const ordersByDay = new Map<string, { count: number; salesFils: number }>();
    for (const o of orders) {
      const dt = new Date(o.createdAt);
      if (!Number.isFinite(dt.getTime())) continue;
      const key = toDateKey(dt);
      const prev = ordersByDay.get(key) || { count: 0, salesFils: 0 };
      ordersByDay.set(key, { count: prev.count + 1, salesFils: prev.salesFils + (o.totalFils || 0) });
    }

    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      const key = toDateKey(d);
      const info = ordersByDay.get(key) || { count: 0, salesFils: 0 };
      return {
        key,
        weekday: d.toLocaleDateString('en-US', { weekday: 'short' }),
        dayNum: d.getDate(),
        isToday: key === toDateKey(today),
        orderCount: info.count,
        salesFils: info.salesFils,
      };
    });

    const headerDate = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 3);
    const monthLabel = headerDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    return { days, monthLabel };
  }, [orders, weekOffset]);

  const selectedDayInfo = useMemo(() => {
    const match = calendarWeek.days.find((d) => d.key === selectedDateKey);
    if (match) return match;
    return calendarWeek.days.find((d) => d.isToday) || calendarWeek.days[0];
  }, [calendarWeek, selectedDateKey]);

  // Top Products (real sales ranking first, fallback to active catalog products)
  const topProducts = useMemo(() => {
    const byId = new Map<number, Product>();
    for (const p of products) byId.set(p.id, p);

    const ranked: Array<{
      id: number;
      title: string;
      imageUrl: string;
      priceFils: number;
      subtitle: string;
      isSalesRanked: boolean;
    }> = [];

    const seen = new Set<number>();
    const sellers = analytics?.bestSellingProducts || [];
    for (const s of sellers) {
      if (ranked.length >= 4) break;
      const match = s.productId != null ? byId.get(s.productId) : undefined;
      if (match) {
        seen.add(match.id);
        ranked.push({
          id: match.id,
          title: match.title,
          imageUrl: match.images?.[0]?.url || '',
          priceFils: match.effectivePriceFils || match.regularPriceFils,
          subtitle: `${s.units} sold`,
          isSalesRanked: true,
        });
      }
    }

    for (const p of products) {
      if (ranked.length >= 4) break;
      if (seen.has(p.id) || p.status !== 'active') continue;
      ranked.push({
        id: p.id,
        title: p.title,
        imageUrl: p.images?.[0]?.url || '',
        priceFils: p.effectivePriceFils || p.regularPriceFils,
        subtitle: p.trackInventory ? `${p.stockQty} in stock` : 'Active',
        isSalesRanked: false,
      });
    }

    return ranked;
  }, [analytics, products]);

  // Real chronological activity feed (orders + low-stock alerts)
  const activityItems = useMemo(() => {
    const items: Array<{
      id: string;
      type: 'orders' | 'stock';
      title: string;
      meta: string;
      time: string;
      sortTs: number;
      initials: string;
      tone: 'gold' | 'emerald' | 'rose' | 'amber';
      onClick: () => void;
    }> = [];

    for (const o of orders.slice(0, 8)) {
      const ts = new Date(o.createdAt).getTime() || 0;
      const tone =
        o.status === 'Delivered'
          ? 'emerald'
          : o.status === 'Cancelled' || o.status === 'Failed'
            ? 'rose'
            : 'gold';
      items.push({
        id: `ord-${o.id}`,
        type: 'orders',
        title: `${o.customerName || 'Customer'} placed ${o.orderNumber}`,
        meta: `${formatAEDFull(o.totalFils)} · ${o.status}`,
        time: getRelativeTime(o.createdAt),
        sortTs: ts,
        initials: getInitials(o.customerName || 'MD'),
        tone,
        onClick: () => onSelectOrder(o),
      });
    }

    for (const p of lowStockProducts.slice(0, 4)) {
      const ts = new Date(p.updatedAt || p.createdAt).getTime() || 0;
      items.push({
        id: `stk-${p.id}`,
        type: 'stock',
        title: p.title,
        meta: p.stockQty === 0 ? 'Out of stock' : `Only ${p.stockQty} units remaining`,
        time: getRelativeTime(p.updatedAt || p.createdAt),
        sortTs: ts,
        initials: p.stockQty === 0 ? '0' : String(p.stockQty),
        tone: p.stockQty === 0 ? 'rose' : 'amber',
        onClick: () => onNavigate('products'),
      });
    }

    const filtered = activityFilter === 'all' ? items : items.filter((i) => i.type === activityFilter);
    return filtered.sort((a, b) => b.sortTs - a.sortTs).slice(0, 6);
  }, [orders, lowStockProducts, activityFilter, onNavigate, onSelectOrder]);

  const adminShortName = useMemo(() => {
    const local = (adminEmail || '').split('@')[0] || 'Admin';
    return local.replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }, [adminEmail]);

  const TOTAL_TICKS = 28;
  const activeTickCount =
    fulfilmentView === 'delivered'
      ? Math.round((fulfilmentStats.deliveredRate / 100) * TOTAL_TICKS)
      : fulfilmentView === 'active'
        ? fulfilmentStats.total > 0
          ? Math.round((fulfilmentStats.pending / fulfilmentStats.total) * TOTAL_TICKS)
          : 0
        : Math.round((fulfilmentStats.rate / 100) * TOTAL_TICKS);

  const primaryHeadlineNumber =
    fulfilmentView === 'delivered'
      ? fulfilmentStats.delivered
      : fulfilmentView === 'active'
        ? fulfilmentStats.pending
        : fulfilmentStats.completed;

  const primaryHeadlineLabel =
    fulfilmentView === 'delivered'
      ? 'orders delivered'
      : fulfilmentView === 'active'
        ? 'orders in progress'
        : 'orders shipped & delivered';

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* LEFT MAIN BENTO COLUMN */}
      <div className="min-w-0 space-y-5 xl:col-span-8">
        {/* 1. OBSIDIAN + DUBAI GOLD HERO BANNER */}
        <section className="relative overflow-hidden rounded-3xl bg-[#0D0D0F] p-5 text-white shadow-[0_12px_32px_rgba(10,10,10,0.14)] sm:p-6">
          {/* Subtle warm golden ambient light — matches MART DUBAI brand accent */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[#FFC107]/18 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-64 rounded-full bg-[#FFC107]/10 blur-3xl"
          />

          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                {getGreeting()}, <span className="text-[#FFC107]">{adminShortName}</span>
              </h2>
              <p className="mt-1.5 text-sm text-white/70">
                <span className="tabular-nums font-semibold text-white">{pendingBadge}</span> pending orders
                <span className="mx-2 text-white/30">·</span>
                <span className="tabular-nums font-semibold text-white">{lowStockProducts.length}</span> low stock
                <span className="mx-2 text-white/30">·</span>
                <span className="tabular-nums font-semibold text-emerald-400">{visitors?.activeCount ?? 0}</span> live
                now
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
              <button
                type="button"
                onClick={() => onNavigate(pendingBadge > 0 ? 'orders' : 'products')}
                className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[#FFC107] px-4 text-xs font-bold text-[#0A0A0A] transition hover:bg-[#F5B400]"
              >
                {pendingBadge > 0 ? 'Review Orders' : 'Manage Products'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onBackToStore}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-white/8 px-3.5 text-xs font-semibold text-white transition hover:bg-white/14"
              >
                Storefront
                <ExternalLink className="h-3.5 w-3.5 text-white/70" />
              </button>
            </div>
          </div>
        </section>

        {/* 2. TOP METRIC ROW: REVENUE + DAILY SALES PILL BAR CHART */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
          {/* Revenue Summary Card */}
          <div className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(10,10,10,0.03)] md:col-span-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-500">Revenue (30d)</p>
                <div className="mt-2 tabular-nums text-2xl font-extrabold tracking-tight text-slate-950 sm:text-[28px]">
                  {formatAEDFull(totalSalesFils)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                title="Open Analytics"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 text-slate-500 transition hover:border-[#FFC107] hover:bg-[#FFF8E1] hover:text-[#0A0A0A]"
              >
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>

            <div className="my-5">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-slate-500">
                <span>Delivered share</span>
                <span className="tabular-nums font-bold text-slate-900">{revenueSharePct}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#FFC107] transition-all duration-500"
                  style={{ width: `${revenueSharePct}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100 pt-3.5 text-left">
              <div className="pr-2">
                <div className="text-[10px] font-medium text-slate-400">Orders</div>
                <div className="mt-0.5 tabular-nums text-sm font-bold text-slate-900">{totalOrdersCount}</div>
              </div>
              <div className="px-2.5">
                <div className="text-[10px] font-medium text-slate-400">Avg Order</div>
                <div className="mt-0.5 truncate tabular-nums text-sm font-bold text-slate-900">
                  {avgOrderFils > 0 ? Math.round(avgOrderFils / 100) : 0}
                  <span className="ml-0.5 text-[10px] font-semibold text-slate-400">{currencyLabel}</span>
                </div>
              </div>
              <div className="pl-2.5">
                <div className="text-[10px] font-medium text-slate-400">Conv.</div>
                <div className="mt-0.5 tabular-nums text-sm font-bold text-emerald-700">
                  {conversionRate.toFixed(1)}%
                </div>
              </div>
            </div>
          </div>

          {/* Rounded Vertical Bar Chart (V15 Growth Card) */}
          <div className="min-w-0 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(10,10,10,0.03)] md:col-span-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">Sales Growth</h3>
                <span className="text-xs text-slate-400">·</span>
                <span className="tabular-nums text-xs font-semibold text-slate-500">
                  {activeChartPoints.length > 0 ? `Last ${activeChartPoints.length} days` : '30d'}
                </span>
              </div>

              <div className="inline-flex rounded-xl bg-slate-100 p-0.5">
                <button
                  type="button"
                  onClick={() => setChartMetric('AED')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    chartMetric === 'AED'
                      ? 'bg-[#0A0A0A] text-[#FFC107]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {currencyLabel}
                </button>
                <button
                  type="button"
                  onClick={() => setChartMetric('orders')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    chartMetric === 'orders'
                      ? 'bg-[#0A0A0A] text-[#FFC107]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Orders
                </button>
              </div>
            </div>

            {activeChartPoints.length === 0 ? (
              <div className="flex h-44 flex-col items-center justify-center rounded-2xl bg-[#F8F9FB] px-4 text-center">
                <TrendingUp className="mb-2 h-6 w-6 text-slate-300" />
                <p className="text-xs font-semibold text-slate-600">No sales recorded yet</p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Daily revenue bars populate automatically as orders come in.
                </p>
              </div>
            ) : (
              <div className="h-44 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart data={activeChartPoints} margin={{ top: 6, right: 4, left: -18, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="#EEF1F4" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="date"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#94A3B8' }}
                      allowDecimals={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(15, 23, 42, 0.04)' }}
                      contentStyle={{
                        backgroundColor: '#0A0A0A',
                        border: 'none',
                        borderRadius: '12px',
                        color: '#FFFFFF',
                        fontSize: '12px',
                        padding: '8px 12px',
                      }}
                      labelStyle={{ color: '#FFC107', fontWeight: 700, marginBottom: '2px' }}
                      itemStyle={{ color: '#FFFFFF' }}
                    />
                    <Bar
                      dataKey={chartMetric}
                      radius={[8, 8, 8, 8]}
                      maxBarSize={24}
                      background={{ fill: '#F3F4F6', radius: 8 }}
                    >
                      {activeChartPoints.map((entry, idx) => (
                        <Cell
                          key={`${entry.date}-${idx}`}
                          fill={entry[chartMetric] === peakChartValue && peakChartValue > 0 ? '#0A0A0A' : '#FFC107'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* 3. MID ROW: FULFILMENT SEGMENTED BAR + NEEDS ATTENTION */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
          {/* Fulfilment Card */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(10,10,10,0.03)] md:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Fulfilment</h3>
              <div className="inline-flex rounded-xl bg-slate-100 p-0.5">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'active', label: 'Active' },
                    { id: 'delivered', label: 'Delivered' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFulfilmentView(opt.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      fulfilmentView === opt.id
                        ? 'bg-[#0A0A0A] text-[#FFC107]'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 flex items-baseline gap-2.5">
              <span className="tabular-nums text-3xl font-extrabold tracking-tight text-slate-950">
                {primaryHeadlineNumber}
              </span>
              <span className="tabular-nums text-lg font-semibold text-slate-300">/ {fulfilmentStats.total}</span>
              <span className="text-xs font-medium text-slate-500">{primaryHeadlineLabel}</span>
            </div>

            {/* Segmented V15 tick progress bar */}
            <div className="mt-4 flex items-center gap-1" aria-label={`Fulfilment progress ${fulfilmentStats.rate}%`}>
              {Array.from({ length: TOTAL_TICKS }, (_, idx) => {
                const filled = idx < activeTickCount;
                const fillColor =
                  fulfilmentView === 'delivered'
                    ? 'bg-emerald-500'
                    : fulfilmentView === 'active'
                      ? 'bg-[#FFC107]'
                      : idx < Math.round((fulfilmentStats.deliveredRate / 100) * TOTAL_TICKS)
                        ? 'bg-emerald-500'
                        : 'bg-[#FFC107]';
                return (
                  <span
                    key={idx}
                    className={`h-5 flex-1 rounded-[3px] transition-colors ${filled ? fillColor : 'bg-slate-200/75'}`}
                  />
                );
              })}
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className="rounded-2xl bg-[#F8F9FB] px-3 py-2.5 text-left transition hover:bg-emerald-50/70"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Delivered
                </div>
                <div className="mt-1 tabular-nums text-lg font-bold text-slate-900">{fulfilmentStats.delivered}</div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className="rounded-2xl bg-[#F8F9FB] px-3 py-2.5 text-left transition hover:bg-[#FFF8E1]"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-700">
                  <Clock className="h-3.5 w-3.5" />
                  In Progress
                </div>
                <div className="mt-1 tabular-nums text-lg font-bold text-slate-900">
                  {fulfilmentStats.pending + fulfilmentStats.shipped}
                </div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className="rounded-2xl bg-[#F8F9FB] px-3 py-2.5 text-left transition hover:bg-rose-50/70"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-700">
                  <XCircle className="h-3.5 w-3.5" />
                  Cancelled
                </div>
                <div className="mt-1 tabular-nums text-lg font-bold text-slate-900">{fulfilmentStats.cancelled}</div>
              </button>
            </div>
          </div>

          {/* Needs Attention Card */}
          <div className="flex flex-col rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(10,10,10,0.03)] md:col-span-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Needs Attention</h3>
              <span className="tabular-nums text-[11px] font-bold text-amber-700">
                {pendingBadge + lowStockProducts.length} items
              </span>
            </div>

            <div className="flex-1 divide-y divide-slate-100">
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className="flex w-full items-center justify-between py-2.5 text-left transition hover:opacity-80"
              >
                <span className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF8E1] text-[#B78103]">
                    <ShoppingBag className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-xs font-bold text-slate-900">Pending orders</span>
                    <span className="block text-[11px] text-slate-500">Awaiting confirmation</span>
                  </span>
                </span>
                <span className="tabular-nums text-sm font-extrabold text-slate-900">{pendingBadge}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('products')}
                className="flex w-full items-center justify-between py-2.5 text-left transition hover:opacity-80"
              >
                <span className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                    <AlertTriangle className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-xs font-bold text-slate-900">Low stock alerts</span>
                    <span className="block text-[11px] text-slate-500">5 units or fewer</span>
                  </span>
                </span>
                <span className="tabular-nums text-sm font-extrabold text-slate-900">{lowStockProducts.length}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('visitors')}
                className="flex w-full items-center justify-between py-2.5 text-left transition hover:opacity-80"
              >
                <span className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <Activity className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-xs font-bold text-slate-900">Live visitors</span>
                    <span className="block text-[11px] text-slate-500">Browsing right now</span>
                  </span>
                </span>
                <span className="tabular-nums text-sm font-extrabold text-emerald-700">
                  {visitors?.activeCount ?? 0}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('app-installs')}
                className="flex w-full items-center justify-between pt-2.5 text-left transition hover:opacity-80"
              >
                <span className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-800">
                    <Smartphone className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-xs font-bold text-slate-900">App installs</span>
                    <span className="block text-[11px] text-slate-500">Track active & removed</span>
                  </span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </button>
            </div>
          </div>
        </div>

        {/* 3B. COUPON VS DIRECT SALES TRACKING */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(10,10,10,0.03)]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF8E1] text-[#0A0A0A]">
                <Tag className="h-4 w-4 text-[#B78103]" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Coupon Sales vs Direct Sales</h3>
                <p className="text-[11px] text-slate-500">
                  {couponStats.workingUnusedCoupons} working · {couponStats.usedCoupons} used · {couponStats.expiredCoupons} expired coupons
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('discounts')}
              className="inline-flex items-center gap-1 rounded-xl bg-[#0A0A0A] px-3 py-1.5 text-[11px] font-bold text-[#FFC107] transition hover:bg-black/85"
            >
              Manage Coupons
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-900">
                Sales via Coupon
              </div>
              <div className="mt-1 tabular-nums text-xl font-black text-slate-950">
                {formatAEDFull(couponStats.couponSalesFils)}
              </div>
              <div className="mt-0.5 text-[11px] font-semibold text-amber-900/80">
                {couponStats.couponOrdersCount} {couponStats.couponOrdersCount === 1 ? 'order' : 'orders'} · {couponStats.couponSalesSharePct}% share
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-[#F8F9FB] p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Direct Sales (No Coupon)
              </div>
              <div className="mt-1 tabular-nums text-xl font-black text-slate-950">
                {formatAEDFull(couponStats.directSalesFils)}
              </div>
              <div className="mt-0.5 text-[11px] font-semibold text-slate-500">
                {couponStats.directOrdersCount} {couponStats.directOrdersCount === 1 ? 'order' : 'orders'} · {couponStats.directSalesSharePct}% share
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Total Discount Given
              </div>
              <div className="mt-1 tabular-nums text-xl font-black text-emerald-700">
                {formatAEDFull(couponStats.totalDiscountGivenFils)}
              </div>
              <div className="mt-0.5 text-[11px] font-semibold text-slate-500">
                {couponStats.comebackUsed}/{couponStats.comebackIssued} comeback redeemed ({couponStats.comebackRedemptionRate}%)
              </div>
            </div>
          </div>

          <div className="mt-4">
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full bg-[#FFC107] transition-all duration-500"
                style={{ width: `${couponStats.couponSalesSharePct}%` }}
                title={`Coupon Sales: ${couponStats.couponSalesSharePct}%`}
              />
              <div
                className="h-full bg-[#0A0A0A] transition-all duration-500"
                style={{ width: `${couponStats.directSalesSharePct}%` }}
                title={`Direct Sales: ${couponStats.directSalesSharePct}%`}
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FFC107]" />
                With Coupon ({couponStats.couponSalesSharePct}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0A0A0A]" />
                Without Coupon ({couponStats.directSalesSharePct}%)
              </span>
            </div>
          </div>
        </section>

        {/* 4. COMPACT RECENT ORDERS TABLE */}
        <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(10,10,10,0.03)]">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h3 className="text-sm font-bold text-slate-900">Recent Orders</h3>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="inline-flex items-center gap-1 text-xs font-bold text-slate-900 transition hover:text-[#B78103]"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {orders.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <ShoppingBag className="mx-auto mb-2 h-7 w-7 text-slate-300" />
              <p className="text-sm font-semibold text-slate-700">No orders yet</p>
              <p className="mt-0.5 text-xs text-slate-400">
                New Cash on Delivery orders will appear here in real time.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 bg-[#F8F9FB] text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    <th className="px-5 py-2.5">Order</th>
                    <th className="px-3 py-2.5">Customer</th>
                    <th className="px-3 py-2.5">Items</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-5 py-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.slice(0, 5).map((o) => {
                    const itemCount = o.items?.reduce((s, it) => s + (it.quantity || 1), 0) || 1;
                    return (
                      <tr
                        key={o.id}
                        onClick={() => onSelectOrder(o)}
                        className="cursor-pointer transition hover:bg-[#FFFDF5]"
                      >
                        <td className="px-5 py-3 font-mono font-bold text-slate-900">{o.orderNumber}</td>
                        <td className="max-w-[180px] truncate px-3 py-3 font-medium text-slate-700">
                          {o.customerName}
                        </td>
                        <td className="px-3 py-3 tabular-nums text-slate-500">{itemCount}</td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold ${
                              STATUS_BADGE[o.status] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {o.status}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right tabular-nums font-bold text-slate-900">
                          {formatAEDFull(o.totalFils)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* RIGHT RAIL: LIVE CALENDAR + TOP PRODUCTS + ACTIVITY FEED */}
      <aside className="min-w-0 space-y-5 xl:col-span-4">
        {/* 1. LIVE WEEK CALENDAR STRIP */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(10,10,10,0.03)]">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">{calendarWeek.monthLabel}</h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w - 1)}
                aria-label="Previous week"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200/80 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w + 1)}
                aria-label="Next week"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200/80 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarWeek.days.map((d) => {
              const selected = d.key === selectedDayInfo.key;
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => setSelectedDateKey(d.key)}
                  className={`flex flex-col items-center rounded-2xl py-2 transition ${
                    selected
                      ? 'bg-[#0A0A0A] text-white shadow-sm'
                      : d.isToday
                        ? 'bg-[#FFF8E1] text-slate-900'
                        : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <span className={`text-[10px] font-semibold ${selected ? 'text-white/65' : 'text-slate-400'}`}>
                    {d.weekday.slice(0, 2)}
                  </span>
                  <span className="mt-1 tabular-nums text-sm font-bold">{d.dayNum}</span>
                  <span
                    className={`mt-1 h-1.5 w-1.5 rounded-full ${
                      d.orderCount > 0 ? (selected ? 'bg-[#FFC107]' : 'bg-amber-500') : 'bg-transparent'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
            <span className="font-medium text-slate-500">
              {selectedDayInfo.isToday ? 'Today' : `${selectedDayInfo.weekday} ${selectedDayInfo.dayNum}`}
            </span>
            <span className="tabular-nums font-bold text-slate-900">
              {selectedDayInfo.orderCount} {selectedDayInfo.orderCount === 1 ? 'order' : 'orders'}
              {selectedDayInfo.salesFils > 0 && (
                <span className="ml-1.5 text-emerald-700">· {formatAEDFull(selectedDayInfo.salesFils)}</span>
              )}
            </span>
          </div>
        </section>

        {/* 2. TOP PRODUCTS */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(10,10,10,0.03)]">
          <div className="mb-3.5 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Top Products</h3>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="text-xs font-semibold text-slate-500 transition hover:text-slate-900"
            >
              Manage
            </button>
          </div>

          {topProducts.length === 0 ? (
            <div className="rounded-2xl bg-[#F8F9FB] px-4 py-8 text-center">
              <Package className="mx-auto mb-1.5 h-6 w-6 text-slate-300" />
              <p className="text-xs font-medium text-slate-500">No active products yet</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {topProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onNavigate('products')}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-slate-100 bg-[#F8F9FB] text-left transition hover:border-[#FFC107] hover:bg-white"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                    {p.imageUrl ? (
                      <img
                        src={p.imageUrl}
                        alt={p.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-slate-300">
                        <Package className="h-6 w-6" />
                      </div>
                    )}
                    <span className="absolute bottom-1.5 right-1.5 rounded-lg bg-[#0A0A0A]/85 px-1.5 py-0.5 tabular-nums text-[10px] font-bold text-[#FFC107]">
                      {formatAEDFull(p.priceFils)}
                    </span>
                  </div>
                  <div className="p-2.5">
                    <div className="line-clamp-1 text-xs font-bold text-slate-900">{p.title}</div>
                    <div className="mt-0.5 tabular-nums text-[10px] font-medium text-slate-500">{p.subtitle}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* 3. ACTIVITY FEED */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(10,10,10,0.03)]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Activity</h3>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              {(['all', 'orders', 'stock'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setActivityFilter(f)}
                  className={`border-b-2 pb-0.5 capitalize transition ${
                    activityFilter === f
                      ? 'border-[#FFC107] text-slate-950'
                      : 'border-transparent text-slate-400 hover:text-slate-700'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {activityItems.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">No recent activity in this filter.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {activityItems.map((item) => {
                const avatarStyle =
                  item.tone === 'emerald'
                    ? 'bg-emerald-50 text-emerald-700'
                    : item.tone === 'rose'
                      ? 'bg-rose-50 text-rose-700'
                      : item.tone === 'amber'
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-[#FFF8E1] text-[#0A0A0A]';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    className="flex w-full items-start gap-3 py-2.5 text-left transition hover:opacity-80"
                  >
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${avatarStyle}`}
                    >
                      {item.initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-slate-900">{item.title}</div>
                      <div className="mt-0.5 truncate text-[11px] text-slate-500">{item.meta}</div>
                    </div>
                    <span className="shrink-0 tabular-nums text-[10px] font-medium text-slate-400">{item.time}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </aside>
    </div>
  );
}
