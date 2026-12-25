import { useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  LayoutTemplate,
  Loader2,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  DEFAULT_THEME_ID,
  getThemeById,
  STORE_THEMES,
  THEME_CACHE_KEY,
  type StoreThemeDefinition,
  type StoreThemeId,
} from '../shared/themes';
import type { StoreSettings } from '../shared/types';

function ThemeMiniPreview({ theme }: { theme: StoreThemeDefinition }) {
  const { swatches, heroLayout, gridDensity, mode } = theme;
  const colsCount =
    gridDensity === 'compact' ? 5 : gridDensity === 'spacious' || gridDensity === 'showcase' ? 3 : 4;
  const isCentered = heroLayout === 'centered';
  const isReversed = heroLayout === 'split-left';
  const isEditorial = heroLayout === 'editorial';

  return (
    <div
      className="relative overflow-hidden rounded-xl border p-2.5 transition-all duration-300"
      style={{
        backgroundColor: swatches.bg,
        borderColor: mode === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)',
      }}
    >
      {/* Mini header bar */}
      <div
        className="mb-2 flex items-center justify-between rounded-md px-2 py-1"
        style={{
          backgroundColor: mode === 'dark' ? 'rgba(15,23,42,0.85)' : 'rgba(255,255,255,0.92)',
          border: `1px solid ${mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)'}`,
        }}
      >
        <div className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: swatches.accent }} />
          <span
            className="h-1.5 w-10 rounded-full"
            style={{ backgroundColor: mode === 'dark' ? '#e2e8f0' : '#0f172a', opacity: 0.85 }}
          />
        </div>
        <div className="flex items-center gap-1">
          <span
            className="h-1.5 w-4 rounded-full"
            style={{ backgroundColor: mode === 'dark' ? '#94a3b8' : '#64748b', opacity: 0.5 }}
          />
          <span className="h-2.5 w-5 rounded-sm" style={{ backgroundColor: swatches.accent }} />
        </div>
      </div>

      {/* Mini 3D Hero Stage matching the theme's actual heroLayout */}
      <div
        className={`relative mb-2 overflow-hidden rounded-lg p-2.5 ${
          isCentered ? 'flex flex-col items-center gap-1.5 text-center' : 'flex items-center justify-between gap-2'
        } ${isReversed ? 'flex-row-reverse' : ''}`}
        style={{
          background: `radial-gradient(circle at 80% 25%, ${swatches.glow}44 0%, transparent 60%), linear-gradient(135deg, ${swatches.stage} 0%, ${swatches.accent} 145%)`,
          minHeight: isCentered ? 68 : 62,
        }}
      >
        <div className={`min-w-0 ${isCentered ? 'flex flex-col items-center' : 'flex-1'}`}>
          <span
            className="mb-1 block h-1 w-9 rounded-full"
            style={{ backgroundColor: swatches.glow, opacity: 0.9 }}
          />
          <span className="mb-1 block h-2 w-20 rounded-full bg-white/95" />
          <span className="mb-1.5 block h-1.5 w-14 rounded-full bg-white/55" />
          <span
            className="inline-block h-3 w-12 rounded shadow-sm"
            style={{
              backgroundColor: swatches.accent,
              boxShadow: `0 2px 0 rgba(0,0,0,0.35), 0 4px 10px ${swatches.glow}44`,
            }}
          />
        </div>
        <div
          className="relative flex shrink-0 items-center justify-center rounded-lg border border-white/25"
          style={{
            width: isEditorial ? 46 : isCentered ? 30 : 38,
            height: isEditorial ? 38 : isCentered ? 26 : 38,
            background: `linear-gradient(145deg, rgba(255,255,255,0.22), rgba(255,255,255,0.05))`,
            boxShadow: `0 6px 14px rgba(0,0,0,0.4), 0 0 14px ${swatches.glow}44`,
          }}
        >
          <span
            className="h-4 w-4 rounded-md"
            style={{ backgroundColor: swatches.glow, opacity: 0.85 }}
          />
        </div>
      </div>

      {/* Mini Product Grid matching the theme's actual gridDensity */}
      <div
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${colsCount}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: colsCount }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-md p-1"
            style={{
              backgroundColor: swatches.card,
              border: `1px solid ${mode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.08)'}`,
              boxShadow:
                mode === 'dark'
                  ? '0 4px 10px rgba(0,0,0,0.35)'
                  : '0 3px 8px -3px rgba(15,23,42,0.12)',
            }}
          >
            <div
              className="mb-1 h-4 w-full rounded-sm"
              style={{
                backgroundColor: mode === 'dark' ? '#1e293b' : '#f1f5f9',
              }}
            />
            <div
              className="mb-1 h-1 w-3/4 rounded-full"
              style={{ backgroundColor: mode === 'dark' ? '#cbd5e1' : '#334155', opacity: 0.75 }}
            />
            <div
              className="h-1.5 w-full rounded-sm"
              style={{ backgroundColor: swatches.accent, opacity: 0.9 }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminThemesPanel({
  settings,
  token,
  onChanged,
  onPreviewStore,
  notify,
}: {
  settings: StoreSettings;
  token: string;
  onChanged: () => Promise<void>;
  onPreviewStore: () => void;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const savedTheme = getThemeById(settings.activeThemeId);
  const [selectedId, setSelectedId] = useState<StoreThemeId>(savedTheme.id);
  const [filterMode, setFilterMode] = useState<'all' | 'light' | 'dark'>('all');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSelectedId(getThemeById(settings.activeThemeId).id);
  }, [settings.activeThemeId]);

  const selectedTheme = getThemeById(selectedId);
  const isDirty = selectedTheme.id !== savedTheme.id;

  const filtered = STORE_THEMES.filter((t) =>
    filterMode === 'all' ? true : t.mode === filterMode,
  );

  const applyTheme = async (themeId: StoreThemeId, openStoreAfter = false) => {
    setSaving(true);
    try {
      const payload = {
        ...settings,
        activeThemeId: themeId,
      };
      await apiFetch('/api/admin/settings', { method: 'PUT', body: JSON.stringify(payload) }, token);
      document.documentElement.dataset.theme = themeId;
      try {
        localStorage.setItem(THEME_CACHE_KEY, themeId);
      } catch {
        // Ignore storage errors
      }
      const next = getThemeById(themeId);
      notify(`"${next.name}" design live storefront par apply ho gaya!`);
      await onChanged();
      if (openStoreAfter) {
        onPreviewStore();
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not apply theme', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Studio Header Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-[#1D4ED8]">
              <Sparkles className="h-3.5 w-3.5" />
              3D Design Studio · {STORE_THEMES.length} Live Themes
            </div>
            <h2 className="mt-2 text-xl font-extrabold text-slate-900 sm:text-2xl">
              Storefront 3D Themes &amp; Layouts
            </h2>
            <p className="mt-1 max-w-2xl text-xs text-slate-500 sm:text-sm">
              Koi bhi 3D design select karein aur <strong>Save &amp; Apply</strong> dabayein—poori
              website ke colors, 3D card depth, hero banner layout, aur product grid density foran
              change ho jayegi.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => applyTheme(DEFAULT_THEME_ID)}
              disabled={saving || savedTheme.id === DEFAULT_THEME_ID}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Default
            </button>
            <button
              type="button"
              onClick={() => applyTheme(selectedTheme.id, false)}
              disabled={saving || !isDirty}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#1E40AF] disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              {isDirty ? `Save & Apply "${selectedTheme.name}"` : 'Already Live'}
            </button>
            <button
              type="button"
              onClick={() => (isDirty ? applyTheme(selectedTheme.id, true) : onPreviewStore())}
              disabled={saving}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 text-xs font-bold text-[#1D4ED8] hover:bg-blue-100 disabled:opacity-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {isDirty ? 'Apply & View Site' : 'View Live Site'}
            </button>
          </div>
        </div>

        {/* Currently active summary strip */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-500">Live Design:</span>
            <span className="inline-flex items-center gap-1.5 font-extrabold text-slate-900">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: savedTheme.swatches.accent }}
              />
              {savedTheme.name}
            </span>
            <span className="text-slate-300">·</span>
            <span className="text-slate-600">{savedTheme.heroLayoutLabel}</span>
            <span className="text-slate-300">·</span>
            <span className="text-slate-600">{savedTheme.gridLayoutLabel}</span>
          </div>

          <div className="flex items-center gap-1">
            {(['all', 'light', 'dark'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setFilterMode(m)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  filterMode === m
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                }`}
              >
                {m === 'light' && <Sun className="h-3 w-3" />}
                {m === 'dark' && <Moon className="h-3 w-3" />}
                {m === 'all' ? `All (${STORE_THEMES.length})` : m === 'light' ? 'Light 3D' : 'Dark 3D'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 10 Theme Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-2">
        {filtered.map((theme, idx) => {
          const isSelected = theme.id === selectedTheme.id;
          const isLive = theme.id === savedTheme.id;

          return (
            <div
              key={theme.id}
              role="button"
              tabIndex={0}
              onClick={() => setSelectedId(theme.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedId(theme.id);
                }
              }}
              className={`group flex cursor-pointer flex-col rounded-2xl border-2 bg-white p-4 text-left transition ${
                isSelected
                  ? 'border-[#1D4ED8] shadow-md ring-4 ring-blue-50'
                  : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
              }`}
            >
              {/* Live Mini 3D Preview */}
              <ThemeMiniPreview theme={theme} />

              {/* Theme Meta */}
              <div className="mt-3.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] font-bold text-slate-400">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <h3 className="text-sm font-extrabold text-slate-900 sm:text-base">
                      {theme.name}
                    </h3>
                    {isLive && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        <Check className="h-3 w-3" />
                        Live
                      </span>
                    )}
                    {isSelected && !isLive && (
                      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
                        Selected
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs font-semibold text-slate-500">{theme.tagline}</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {theme.description}
                  </p>
                </div>

                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold ${
                    theme.mode === 'dark'
                      ? 'bg-slate-900 text-slate-100'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {theme.mode === 'dark' ? <Moon className="h-3 w-3" /> : <Sun className="h-3 w-3" />}
                  {theme.mode === 'dark' ? 'Dark' : 'Light'}
                </span>
              </div>

              {/* Specs & Swatches */}
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-slate-600">
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1">
                    <Sparkles className="h-3 w-3 text-[#1D4ED8]" />
                    {theme.surfaceStyle}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1">
                    <LayoutTemplate className="h-3 w-3 text-slate-500" />
                    {theme.heroLayoutLabel}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-1">
                    {theme.gridLayoutLabel}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  {[
                    theme.swatches.bg,
                    theme.swatches.stage,
                    theme.swatches.accent,
                    theme.swatches.glow,
                  ].map((hex, sIdx) => (
                    <span
                      key={sIdx}
                      title={hex}
                      className="h-4 w-4 rounded-full border border-slate-300/70 shadow-sm"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
