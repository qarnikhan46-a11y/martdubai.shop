import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckSquare,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatAEDFull, type Product, type StoreSettings } from '../shared/types';

interface AdminHeroBannerPanelProps {
  settings: StoreSettings;
  products: Product[];
  token: string;
  onChanged: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}

export function AdminHeroBannerPanel({
  settings,
  products,
  token,
  onChanged,
  notify,
}: AdminHeroBannerPanelProps) {
  const [heroIds, setHeroIds] = useState<number[]>(() =>
    [...products]
      .filter((p) => p.showInHero)
      .sort((a, b) => (a.heroSortOrder ?? 0) - (b.heroSortOrder ?? 0) || a.id - b.id)
      .map((p) => p.id),
  );
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [togglingSection, setTogglingSection] = useState(false);

  const heroSection = settings.sections.find((s) => s.id === 'hero_slider');
  const heroEnabled = heroSection ? heroSection.enabled : true;

  // Keep selected list synced if products are updated elsewhere (e.g., inside Products tab)
  useEffect(() => {
    const serverIds = [...products]
      .filter((p) => p.showInHero)
      .sort((a, b) => (a.heroSortOrder ?? 0) - (b.heroSortOrder ?? 0) || a.id - b.id)
      .map((p) => p.id);
    setHeroIds(serverIds);
  }, [products]);

  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const selectedSet = useMemo(() => new Set(heroIds), [heroIds]);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.categoryName || '').toLowerCase().includes(q)
      );
    });
  }, [products, search]);

  const toggleProduct = (productId: number) => {
    setHeroIds((prev) => {
      if (prev.includes(productId)) {
        return prev.filter((id) => id !== productId);
      }
      if (prev.length >= 50) {
        notify('Maximum 50 products allowed in the Hero Banner slider.', true);
        return prev;
      }
      return [...prev, productId];
    });
  };

  const selectQuickBatch = (count: number) => {
    const activeIds = products
      .filter((p) => p.status === 'active')
      .slice(0, count)
      .map((p) => p.id);
    if (activeIds.length === 0) {
      notify('No active products available yet. Add products first.', true);
      return;
    }
    setHeroIds(activeIds);
    notify(`Selected ${activeIds.length} products. Click "Save Hero Banner" to publish.`);
  };

  const moveHero = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= heroIds.length) return;
    setHeroIds((prev) => {
      const next = [...prev];
      const tmp = next[idx];
      next[idx] = next[target];
      next[target] = tmp;
      return next;
    });
  };

  const saveHeroProducts = async () => {
    setSaving(true);
    try {
      await apiFetch(
        '/api/admin/hero-products',
        { method: 'PUT', body: JSON.stringify({ productIds: heroIds }) },
        token,
      );
      notify(`Hero Banner saved (${heroIds.length} ${heroIds.length === 1 ? 'slide' : 'slides'} live).`);
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save Hero Banner', true);
    } finally {
      setSaving(false);
    }
  };

  const toggleHeroSectionVisibility = async () => {
    setTogglingSection(true);
    try {
      const nextEnabled = !heroEnabled;
      const nextSections = settings.sections.some((s) => s.id === 'hero_slider')
        ? settings.sections.map((s) => (s.id === 'hero_slider' ? { ...s, enabled: nextEnabled } : s))
        : [{ id: 'hero_slider' as const, label: 'Hero Product Showcase', enabled: nextEnabled, order: 1 }, ...settings.sections];
      await apiFetch(
        '/api/admin/settings',
        { method: 'PUT', body: JSON.stringify({ ...settings, sections: nextSections }) },
        token,
      );
      notify(nextEnabled ? 'Hero Banner is now visible on homepage.' : 'Hero Banner hidden from homepage.');
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update visibility', true);
    } finally {
      setTogglingSection(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900">Hero Banner Slider</h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                heroIds.length > 0 && heroEnabled
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {heroEnabled ? `${heroIds.length} Slides Selected` : 'Hidden'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Choose exactly which products appear in the top sliding Hero Banner on your homepage. You can add 6, 7, 10, or up to 50 products and reorder them freely.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={togglingSection}
            onClick={toggleHeroSectionVisibility}
            className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-bold transition ${
              heroEnabled
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {heroEnabled ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            {heroEnabled ? 'Visible' : 'Hidden'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={saveHeroProducts}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#000000] px-5 text-sm font-bold text-[#FFC107] transition hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Save Hero Banner
          </button>
        </div>
      </div>

      {/* Selected Slides Order */}
      <div className="rounded-xl border-2 border-amber-300 bg-amber-50/40 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Active Slide Order ({heroIds.length} selected)
            </h3>
            <p className="text-xs text-slate-600">
              ONLY these products will appear in the top sliding banner on your store.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => selectQuickBatch(8)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-400 bg-white px-3 text-[11px] font-bold text-slate-800 hover:bg-amber-100"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              Auto-Select Top 8
            </button>
            {heroIds.length > 0 && (
              <button
                type="button"
                onClick={() => setHeroIds([])}
                className="h-8 rounded-lg border border-slate-300 bg-white px-3 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        {heroIds.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-amber-300 bg-white p-8 text-center">
            <p className="text-sm font-bold text-slate-800">No products selected for the Hero Banner yet.</p>
            <p className="mt-1 text-xs text-slate-500">
              Pick 6–8 (or more) products from the list below and click <strong>Save Hero Banner</strong>.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {heroIds.map((pid, idx) => {
              const p = productById.get(pid);
              if (!p) return null;
              return (
                <div
                  key={pid}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 shadow-xs"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#000000] text-xs font-extrabold text-[#FFC107]">
                    {idx + 1}
                  </span>
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 p-1">
                    {p.images[0]?.url ? (
                      <img
                        src={p.images[0].url}
                        alt={p.title}
                        className="h-full w-full object-contain"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="text-[10px] font-bold text-slate-400">IMG</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-slate-900">{p.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {formatAEDFull(p.effectivePriceFils)}
                      {p.status !== 'active' ? ` · ${p.status}` : ''}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveHero(idx, -1)}
                      disabled={idx === 0}
                      title="Move up"
                      aria-label={`Move ${p.title} up`}
                      className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveHero(idx, 1)}
                      disabled={idx === heroIds.length - 1}
                      title="Move down"
                      aria-label={`Move ${p.title} down`}
                      className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleProduct(pid)}
                      title="Remove from banner"
                      aria-label={`Remove ${p.title}`}
                      className="rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick One-Click Product Picker */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Select Products to Add / Remove ({products.length} total)
            </h3>
            <p className="text-xs text-slate-500">
              Tap any product card below to add or remove it from the Hero Banner slider instantly.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products..."
              className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-xs outline-none focus:border-slate-900"
            />
          </div>
        </div>

        {filteredCatalog.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-400">No matching products found.</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCatalog.map((p) => {
              const checked = selectedSet.has(p.id);
              const slideNum = checked ? heroIds.indexOf(p.id) + 1 : null;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleProduct(p.id)}
                  className={`flex items-center gap-3 rounded-xl border-2 p-2.5 text-left transition ${
                    checked
                      ? 'border-[#FFC107] bg-amber-50/70'
                      : 'border-slate-200 bg-white hover:border-slate-400'
                  }`}
                >
                  <div className="shrink-0 text-slate-700">
                    {checked ? (
                      <CheckSquare className="h-5 w-5 text-slate-900" />
                    ) : (
                      <Square className="h-5 w-5 text-slate-300" />
                    )}
                  </div>
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 p-1">
                    {p.images[0]?.url ? (
                      <img
                        src={p.images[0].url}
                        alt={p.title}
                        className="h-full w-full object-contain"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <Plus className="h-4 w-4 text-slate-300" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-slate-900">{p.title}</div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <span>{formatAEDFull(p.effectivePriceFils)}</span>
                      {p.status !== 'active' && (
                        <span className="rounded bg-slate-200 px-1.5 py-0.2 text-[9px] font-bold uppercase text-slate-600">
                          {p.status}
                        </span>
                      )}
                    </div>
                  </div>
                  {slideNum && (
                    <span className="shrink-0 rounded bg-[#000000] px-2 py-0.5 text-[10px] font-black text-[#FFC107]">
                      #{slideNum}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Save Button */}
      <div className="flex justify-end">
        <button
          type="button"
          disabled={saving}
          onClick={saveHeroProducts}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#000000] px-6 text-sm font-bold text-[#FFC107] transition hover:bg-slate-800 disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          Save Hero Banner ({heroIds.length})
        </button>
      </div>
    </div>
  );
}
