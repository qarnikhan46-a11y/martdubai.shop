import { useEffect, useState } from 'react';
import { Bell, Check, Clock, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { resolveHomepageContent } from '../data/homepageDefaults';
import { apiFetch } from '../lib/api';
import {
  formatAED,
  type Product,
  type SalesPopupConfig,
  type SalesPopupItem,
  type StoreSettings,
} from '../shared/types';

export function AdminSalesPopupPanel({
  settings,
  products,
  token,
  onChanged,
  notify,
}: {
  settings: StoreSettings;
  products: Product[];
  token: string;
  onChanged: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const initialCfg = (): SalesPopupConfig => {
    const existing = resolveHomepageContent(settings).salesPopup;
    return {
      enabled: Boolean(existing?.enabled),
      intervalSeconds: Math.max(9, Math.round(Number(existing?.intervalSeconds) || 10)),
      durationSeconds: Math.min(8, Math.max(4, Math.round(Number(existing?.durationSeconds) || 5))),
      items: Array.isArray(existing?.items) ? existing.items : [],
    };
  };

  const [cfg, setCfg] = useState<SalesPopupConfig>(initialCfg);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setCfg(initialCfg());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings]);

  const activeProducts = products.filter((p) => p.status === 'active');
  const filteredCatalog = activeProducts.filter(
    (p) =>
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase()),
  );

  const toggleProduct = (prodId: number) => {
    setCfg((prev) => {
      const exists = prev.items.some((it) => it.productId === prodId);
      if (exists) {
        return { ...prev, items: prev.items.filter((it) => it.productId !== prodId) };
      }
      const nextItem: SalesPopupItem = {
        productId: prodId,
        badgeText: 'Featured Order',
        timeLabel: '2 min ago',
        location: 'Dubai',
      };
      return { ...prev, items: [...prev.items, nextItem] };
    });
  };

  const updateItem = (idx: number, patch: Partial<SalesPopupItem>) => {
    setCfg((prev) => {
      const next = [...prev.items];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, items: next };
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const sanitized: SalesPopupConfig = {
        enabled: Boolean(cfg.enabled),
        intervalSeconds: Math.max(9, Math.round(Number(cfg.intervalSeconds) || 10)),
        durationSeconds: Math.min(8, Math.max(4, Math.round(Number(cfg.durationSeconds) || 5))),
        items: cfg.items
          .filter((it) => Number(it.productId) > 0)
          .slice(0, 20)
          .map((it) => ({
            productId: Number(it.productId),
            badgeText: String(it.badgeText || 'Popular Pick').trim().slice(0, 32),
            timeLabel: String(it.timeLabel || 'Recently').trim().slice(0, 32),
            location: String(it.location || '').trim().slice(0, 32),
          })),
      };
      const nextHomepage = {
        ...resolveHomepageContent(settings),
        salesPopup: sanitized,
      };
      await apiFetch(
        '/api/admin/settings',
        { method: 'PUT', body: JSON.stringify({ homepageContent: nextHomepage }) },
        token,
      );
      await onChanged();
      notify(
        `Sales popup saved (${sanitized.enabled ? 'ON' : 'OFF'} · ${sanitized.items.length} products · ${sanitized.intervalSeconds}s gap).`,
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save sales popup settings', true);
    } finally {
      setSaving(false);
    }
  };

  const productById = new Map<number, Product>(products.map((p) => [p.id, p]));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Bottom-Left Sales Popup</h2>
          <p className="text-sm text-slate-500">
            Select 6–7+ products to rotate cleanly in the bottom-left corner with custom time labels and at least 9 seconds between cards.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0A0A0A] px-5 text-sm font-bold text-white shadow-xs transition hover:bg-black/85 disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 text-[#FFC107]" />}
          Save Popup Settings
        </button>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-3">
        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <input
            type="checkbox"
            checked={cfg.enabled}
            onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })}
            className="h-4 w-4 accent-[#0A0A0A]"
          />
          <div>
            <div className="text-xs font-extrabold text-slate-900">Enable Popup</div>
            <div className="text-[11px] text-slate-500">Show bottom-left card live</div>
          </div>
        </label>

        <label className="block rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
            <Clock className="h-3.5 w-3.5 text-[#B88400]" />
            Gap Between Cards (seconds)
          </div>
          <input
            type="number"
            min={9}
            max={120}
            value={cfg.intervalSeconds}
            onChange={(e) =>
              setCfg({ ...cfg, intervalSeconds: Math.max(9, Math.round(Number(e.target.value) || 9)) })
            }
            className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-bold"
          />
          <span className="mt-0.5 block text-[10px] text-slate-500">Minimum 9 seconds enforced</span>
        </label>

        <label className="block rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
            <Bell className="h-3.5 w-3.5 text-[#B88400]" />
            Visible Duration (seconds)
          </div>
          <input
            type="number"
            min={4}
            max={8}
            value={cfg.durationSeconds}
            onChange={(e) =>
              setCfg({
                ...cfg,
                durationSeconds: Math.min(8, Math.max(4, Math.round(Number(e.target.value) || 5))),
              })
            }
            className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-bold"
          />
          <span className="mt-0.5 block text-[10px] text-slate-500">4–8 seconds per card</span>
        </label>
      </div>

      {/* Selected Popup Products */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-900">
            Selected Products ({cfg.items.length})
          </h3>
          <span className="rounded-full bg-[#FFF8DC] px-2.5 py-0.5 text-[11px] font-bold text-[#0A0A0A] ring-1 ring-[#FFC107]">
            Recommended: 6–8 products
          </span>
        </div>

        {cfg.items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-6 text-center text-xs text-slate-500">
            No products selected yet. Pick products from the catalog list below.
          </p>
        ) : (
          <div className="space-y-2.5">
            {cfg.items.map((item, idx) => {
              const p = productById.get(Number(item.productId));
              return (
                <div
                  key={`${item.productId}-${idx}`}
                  className="grid grid-cols-1 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-12"
                >
                  <div className="flex items-center gap-2.5 sm:col-span-4">
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white">
                      {p?.images?.[0]?.url && (
                        <img
                          src={p.images[0].url}
                          alt={p.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-slate-900">
                        {p?.title || `Product #${item.productId}`}
                      </div>
                      {p && (
                        <div className="text-[11px] font-semibold text-slate-500">
                          {formatAED(p.effectivePriceFils)}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="sm:col-span-3">
                    <input
                      value={item.badgeText}
                      onChange={(e) => updateItem(idx, { badgeText: e.target.value })}
                      placeholder="Badge (e.g. Trending)"
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <input
                      value={item.timeLabel}
                      onChange={(e) => updateItem(idx, { timeLabel: e.target.value })}
                      placeholder="e.g. 2 min ago"
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <input
                      value={item.location || ''}
                      onChange={(e) => updateItem(idx, { location: e.target.value })}
                      placeholder="City (e.g. Dubai)"
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                    />
                  </div>
                  <div className="flex justify-end sm:col-span-1">
                    <button
                      type="button"
                      onClick={() =>
                        setCfg((prev) => ({
                          ...prev,
                          items: prev.items.filter((_, i) => i !== idx),
                        }))
                      }
                      aria-label="Remove item"
                      className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Product Selector Catalog */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-900">Choose Products from Catalog</h3>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs sm:w-64"
          />
        </div>
        <div className="grid max-h-[380px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCatalog.map((p) => {
            const selected = cfg.items.some((it) => it.productId === p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => toggleProduct(p.id)}
                className={`flex items-center gap-2.5 rounded-xl border p-2 text-left transition ${
                  selected
                    ? 'border-[#0A0A0A] bg-[#FFF8DC]/60'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                  {p.images?.[0]?.url && (
                    <img
                      src={p.images[0].url}
                      alt={p.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold text-slate-900">{p.title}</div>
                  <div className="text-[11px] font-semibold text-slate-500">
                    {formatAED(p.effectivePriceFils)}
                  </div>
                </div>
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                    selected ? 'bg-[#0A0A0A] text-[#FFC107]' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {selected ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
