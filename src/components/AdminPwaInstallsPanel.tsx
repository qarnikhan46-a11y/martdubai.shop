import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  Download,
  Info,
  Loader2,
  LogOut,
  Monitor,
  RefreshCw,
  Search,
  Smartphone,
  Tablet,
  Trash2,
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
import { apiFetch } from '../lib/api';
import type { PwaInstallRecord, PwaInstallSource, PwaInstallStatus } from '../shared/types';

const DAY_MS = 24 * 60 * 60 * 1000;

const SOURCE_LABELS: Record<PwaInstallSource, string> = {
  header_button: 'Header Button',
  install_banner: 'Install Banner',
  browser_prompt: 'Browser Prompt',
  standalone_open: 'App Launch',
};

const SOURCE_COLORS: Record<PwaInstallSource, string> = {
  header_button: '#F59E0B',
  install_banner: '#10B981',
  browser_prompt: '#6366F1',
  standalone_open: '#0EA5E9',
};

const PLATFORM_LABELS: Record<string, string> = {
  android: 'Android',
  ios: 'iPhone / iPad',
  desktop: 'Desktop',
  other: 'Other',
};

const PLATFORM_COLORS: Record<string, string> = {
  android: '#10B981',
  ios: '#0F172A',
  desktop: '#6366F1',
  other: '#94A3B8',
};

function getEffectiveStatus(rec: PwaInstallRecord): PwaInstallStatus {
  if (rec.status === 'uninstalled') return 'uninstalled';
  const lastMs = Date.parse(rec.lastSeenAt || rec.updatedAt || rec.installedAt);
  if (!Number.isFinite(lastMs)) return rec.status;
  const ageDays = (Date.now() - lastMs) / DAY_MS;
  if (ageDays > 30) return 'uninstalled';
  if (ageDays > 14 || rec.status === 'inactive') return 'inactive';
  return 'active';
}

function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  if (days === 1) return '1 day ago';
  if (days < 30) return `${days} days ago`;
  return new Date(ts).toLocaleDateString();
}

function formatPageLabel(path: string): string {
  const clean = (path || '/').trim() || '/';
  if (clean === '/') return 'Home (/)';
  if (clean === '/products') return 'All Products (/products)';
  if (clean === '/categories') return 'Categories (/categories)';
  if (clean.startsWith('/product/')) {
    const slug = clean.replace('/product/', '').slice(0, 28);
    return `Product: ${slug}`;
  }
  return clean.slice(0, 38);
}

const STATUS_STYLE: Record<PwaInstallStatus, { label: string; className: string }> = {
  active: {
    label: 'Working / Active',
    className: 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300',
  },
  inactive: {
    label: 'Inactive (14–30d)',
    className: 'bg-amber-100 text-amber-800 ring-1 ring-amber-300',
  },
  uninstalled: {
    label: 'Uninstalled / Lost',
    className: 'bg-rose-100 text-rose-800 ring-1 ring-rose-300',
  },
};

export function AdminPwaInstallsPanel({
  token,
  notify,
}: {
  token: string;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [records, setRecords] = useState<PwaInstallRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | PwaInstallStatus>('all');
  const [search, setSearch] = useState('');

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ installs: PwaInstallRecord[] }>(
        '/api/admin/pwa-installs',
        {},
        token,
      );
      setRecords(Array.isArray(res.installs) ? res.installs : []);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load app install analytics.', true);
    } finally {
      setLoading(false);
    }
  }, [token, notify]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const enriched = useMemo(
    () =>
      records.map((r) => ({
        ...r,
        effectiveStatus: getEffectiveStatus(r),
      })),
    [records],
  );

  const stats = useMemo(() => {
    const total = enriched.length;
    const active = enriched.filter((r) => r.effectiveStatus === 'active').length;
    const inactive = enriched.filter((r) => r.effectiveStatus === 'inactive').length;
    const uninstalled = enriched.filter((r) => r.effectiveStatus === 'uninstalled').length;
    const totalSessions = enriched.reduce((sum, r) => sum + (r.sessionsCount || 0), 0);
    const activeRate = total > 0 ? Math.round((active / total) * 100) : 0;

    // Group by source
    const sourceMap = new Map<PwaInstallSource, number>();
    // Group by platform
    const platformMap = new Map<string, number>();
    // Group by install page
    const installPageMap = new Map<string, number>();
    // Group by exit page
    const exitPageMap = new Map<string, number>();
    // Group by device type
    const deviceMap = new Map<string, number>();

    for (const r of enriched) {
      sourceMap.set(r.source, (sourceMap.get(r.source) || 0) + 1);
      platformMap.set(r.platform, (platformMap.get(r.platform) || 0) + 1);
      installPageMap.set(r.installPage || '/', (installPageMap.get(r.installPage || '/') || 0) + 1);
      exitPageMap.set(r.exitPage || r.lastPage || '/', (exitPageMap.get(r.exitPage || r.lastPage || '/') || 0) + 1);
      deviceMap.set(r.deviceType, (deviceMap.get(r.deviceType) || 0) + 1);
    }

    const sourceData = (['header_button', 'install_banner', 'browser_prompt', 'standalone_open'] as PwaInstallSource[])
      .map((src) => ({
        key: src,
        name: SOURCE_LABELS[src],
        count: sourceMap.get(src) || 0,
        color: SOURCE_COLORS[src],
      }))
      .sort((a, b) => b.count - a.count);

    const platformData = ['android', 'ios', 'desktop', 'other']
      .map((p) => ({
        key: p,
        name: PLATFORM_LABELS[p] || p,
        count: platformMap.get(p) || 0,
        color: PLATFORM_COLORS[p] || '#94A3B8',
      }))
      .filter((x) => x.count > 0 || x.key !== 'other')
      .sort((a, b) => b.count - a.count);

    const topInstallPages = Array.from(installPageMap.entries())
      .map(([path, count]) => ({ path, count, pct: total > 0 ? Math.round((count / total) * 100) : 0 }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const topExitPages = Array.from(exitPageMap.entries())
      .map(([path, count]) => ({ path, count, pct: total > 0 ? Math.round((count / total) * 100) : 0 }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const mobileCount = deviceMap.get('mobile') || 0;
    const tabletCount = deviceMap.get('tablet') || 0;
    const desktopCount = deviceMap.get('desktop') || 0;

    return {
      total,
      active,
      inactive,
      uninstalled,
      totalSessions,
      activeRate,
      mobileCount,
      tabletCount,
      desktopCount,
      sourceData,
      platformData,
      topInstallPages,
      topExitPages,
    };
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter((r) => {
      if (statusFilter !== 'all' && r.effectiveStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        r.installId.toLowerCase().includes(q) ||
        r.platform.toLowerCase().includes(q) ||
        r.deviceType.toLowerCase().includes(q) ||
        r.browser.toLowerCase().includes(q) ||
        (SOURCE_LABELS[r.source] || '').toLowerCase().includes(q) ||
        r.installPage.toLowerCase().includes(q) ||
        r.exitPage.toLowerCase().includes(q)
      );
    });
  }, [enriched, statusFilter, search]);

  const handleStatusChange = async (installId: string, nextStatus: PwaInstallStatus) => {
    setBusyId(installId);
    try {
      await apiFetch(
        `/api/admin/pwa-installs/${encodeURIComponent(installId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus }),
        },
        token,
      );
      setRecords((prev) =>
        prev.map((r) =>
          r.installId === installId
            ? { ...r, status: nextStatus, updatedAt: new Date().toISOString() }
            : r,
        ),
      );
      notify(`Install status updated to ${nextStatus}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update status.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (installId: string) => {
    setBusyId(installId);
    try {
      await apiFetch(
        `/api/admin/pwa-installs/${encodeURIComponent(installId)}`,
        { method: 'DELETE' },
        token,
      );
      setRecords((prev) => prev.filter((r) => r.installId !== installId));
      setConfirmDeleteId(null);
      notify('Install record removed.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not delete record.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) return;
    const headers = [
      'Install ID',
      'Status',
      'Platform',
      'Device',
      'Browser',
      'Source',
      'Install Page',
      'Last Page',
      'Exit Page',
      'Sessions',
      'Installed At',
      'Last Seen At',
    ];
    const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filtered.map((r) =>
      [
        r.installId,
        r.effectiveStatus,
        r.platform,
        r.deviceType,
        r.browser,
        SOURCE_LABELS[r.source] || r.source,
        r.installPage,
        r.lastPage,
        r.exitPage,
        r.sessionsCount,
        r.installedAt,
        r.lastSeenAt,
      ]
        .map(escape)
        .join(','),
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mart-dubai-app-installs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const DeviceIcon = ({ type }: { type: string }) => {
    if (type === 'tablet') return <Tablet className="h-4 w-4 text-slate-600" />;
    if (type === 'desktop') return <Monitor className="h-4 w-4 text-slate-600" />;
    return <Smartphone className="h-4 w-4 text-slate-600" />;
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-[#0A0A0A] via-[#171717] to-[#26200D] p-5 text-white shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FFC107] text-[#0A0A0A] shadow-md">
            <Smartphone className="h-6 w-6 stroke-[2.2]" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-white">
              App Installs &amp; Usage Analytics
            </h2>
            <p className="text-xs font-medium text-white/70">
              Track how many users installed your app, where they installed from, active vs uninstalled status, and top exit pages.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={loadRecords}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FFC107] px-3.5 text-xs font-black text-[#0A0A0A] transition hover:brightness-95 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Total Installs
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Smartphone className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-3xl font-black text-slate-900 tabular-nums">
            {stats.total}
          </div>
          <div className="mt-1 flex items-center gap-2 text-[11px] font-semibold text-slate-500">
            <span>{stats.mobileCount} mobile</span>
            <span>·</span>
            <span>{stats.tabletCount} tablet</span>
            <span>·</span>
            <span>{stats.desktopCount} desktop</span>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Working / Active
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-3xl font-black text-emerald-900 tabular-nums">
            {stats.active}
          </div>
          <div className="mt-1 text-[11px] font-bold text-emerald-700">
            {stats.activeRate}% retention · {stats.totalSessions} total opens
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
              Inactive (14–30d)
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-3xl font-black text-amber-900 tabular-nums">
            {stats.inactive}
          </div>
          <div className="mt-1 text-[11px] font-semibold text-amber-700">
            No app launch in 14–30 days
          </div>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-rose-700">
              Uninstalled / Lost
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
              <XCircle className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-3xl font-black text-rose-900 tabular-nums">
            {stats.uninstalled}
          </div>
          <div className="mt-1 text-[11px] font-semibold text-rose-700">
            Marked uninstalled or 30d+ silent
          </div>
        </div>
      </div>

      {/* Honest Uninstall Detection Note */}
      <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-4 py-3 text-xs text-slate-700">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
        <p>
          <strong>Auto Uninstall Detection:</strong> When a user uninstalls the app on Android, Chrome, or Edge and revisits your website in the browser, it is <strong>automatically marked Uninstalled</strong>. If they reinstall, it flips back to <em>Working</em>. Devices silent for <strong>14–30 days</strong> show as <em>Inactive</em>, and <strong>30+ days</strong> without opening are automatically moved to <em>Uninstalled / Lost</em>.
        </p>
      </div>

      {/* Visual Breakdown Charts Row */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-extrabold text-slate-900">
            Where Installs Came From (Source)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Compare Header button, Mobile/Tablet notification banner &amp; direct app launches
          </p>
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.sourceData} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={108}
                  tick={{ fontSize: 11, fontWeight: 600, fill: '#334155' }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(15, 23, 42, 0.04)' }}
                  contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }}
                />
                <Bar dataKey="count" radius={[0, 8, 8, 0]} barSize={22}>
                  {stats.sourceData.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-extrabold text-slate-900">
            Installs by Platform
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Android, iPhone / iPad &amp; Desktop breakdown
          </p>
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.platformData} margin={{ top: 8, right: 16, left: -12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fontWeight: 600, fill: '#334155' }}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  cursor={{ fill: 'rgba(15, 23, 42, 0.04)' }}
                  contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }}
                />
                <Bar dataKey="count" radius={[8, 8, 0, 0]} barSize={44}>
                  {stats.platformData.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top Install Pages & Top Exit Pages */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-600" />
            <h3 className="text-sm font-extrabold text-slate-900">Top Install Pages</h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Pages where customers tapped to install your app most often
          </p>
          {stats.topInstallPages.length === 0 ? (
            <p className="mt-6 text-center text-xs font-medium text-slate-400">
              No install page data yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {stats.topInstallPages.map((row) => (
                <div key={row.path}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-slate-700" title={row.path}>
                      {formatPageLabel(row.path)}
                    </span>
                    <span className="shrink-0 font-bold text-slate-900 tabular-nums">
                      {row.count} ({row.pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${Math.max(4, row.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <LogOut className="h-4 w-4 text-rose-600" />
            <h3 className="text-sm font-extrabold text-slate-900">
              Top Exit Pages (Where Users Leave App)
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Last screen users viewed before closing or leaving the installed app
          </p>
          {stats.topExitPages.length === 0 ? (
            <p className="mt-6 text-center text-xs font-medium text-slate-400">
              No exit page data recorded yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {stats.topExitPages.map((row) => (
                <div key={row.path}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-slate-700" title={row.path}>
                      {formatPageLabel(row.path)}
                    </span>
                    <span className="shrink-0 font-bold text-rose-700 tabular-nums">
                      {row.count} ({row.pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-rose-500 transition-all"
                      style={{ width: `${Math.max(4, row.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Records Table Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'active', 'inactive', 'uninstalled'] as const).map((st) => {
              const count =
                st === 'all'
                  ? stats.total
                  : st === 'active'
                    ? stats.active
                    : st === 'inactive'
                      ? stats.inactive
                      : stats.uninstalled;
              const activeBtn = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    activeBtn
                      ? 'bg-[#0A0A0A] text-[#FFC107]'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st === 'all'
                    ? 'All'
                    : st === 'active'
                      ? 'Working'
                      : st === 'inactive'
                        ? 'Inactive'
                        : 'Uninstalled'}{' '}
                  ({count})
                </button>
              );
            })}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter platform, page, source..."
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs font-medium outline-none focus:border-amber-400 focus:bg-white"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-amber-500" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <Smartphone className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-2 text-sm font-bold text-slate-600">No app install records yet</p>
            <p className="mt-1 text-xs text-slate-400">
              As soon as shoppers install the app or launch it from their Home Screen, stats appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Device / Browser</th>
                  <th className="px-4 py-3">Install Source</th>
                  <th className="px-4 py-3">Install Page</th>
                  <th className="px-4 py-3">Exit Page</th>
                  <th className="px-4 py-3">Opens</th>
                  <th className="px-4 py-3">Last Active</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((r) => {
                  const badge = STATUS_STYLE[r.effectiveStatus];
                  const isBusy = busyId === r.installId;
                  return (
                    <tr key={r.installId} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100">
                            <DeviceIcon type={r.deviceType} />
                          </span>
                          <div>
                            <div className="font-bold text-slate-900">
                              {PLATFORM_LABELS[r.platform] || r.platform} · {r.deviceType}
                            </div>
                            <div className="font-mono text-[10px] text-slate-400">
                              {r.browser} · {r.installId.slice(0, 12)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="inline-flex rounded-lg px-2 py-0.5 text-[11px] font-bold text-white"
                          style={{ backgroundColor: SOURCE_COLORS[r.source] || '#64748B' }}
                        >
                          {SOURCE_LABELS[r.source] || r.source}
                        </span>
                      </td>
                      <td className="max-w-[160px] truncate px-4 py-3 font-medium text-slate-700" title={r.installPage}>
                        {formatPageLabel(r.installPage)}
                      </td>
                      <td className="max-w-[160px] truncate px-4 py-3 font-semibold text-rose-700" title={r.exitPage}>
                        {formatPageLabel(r.exitPage)}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900 tabular-nums">
                        {r.sessionsCount}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <div>{formatRelativeTime(r.lastSeenAt)}</div>
                        <div className="text-[10px] text-slate-400">
                          Installed {formatRelativeTime(r.installedAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={r.status}
                          disabled={isBusy}
                          onChange={(e) =>
                            handleStatusChange(r.installId, e.target.value as PwaInstallStatus)
                          }
                          aria-label="Update install status"
                          className={`rounded-lg px-2 py-1 text-[11px] font-bold outline-none ${badge.className}`}
                        >
                          <option value="active">Working</option>
                          <option value="inactive">Inactive</option>
                          <option value="uninstalled">Uninstalled</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {confirmDeleteId === r.installId ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDelete(r.installId)}
                              className="rounded-lg bg-rose-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-rose-700"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600 hover:bg-slate-200"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(r.installId)}
                            aria-label="Delete install record"
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
