import { useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  Loader2,
  Palette,
  RotateCcw,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  DEFAULT_THEME_ID,
  getThemeById,
  STORE_THEMES,
  syncThemeFavicon,
  THEME_CACHE_KEY,
  type StoreThemeDefinition,
  type StoreThemeId,
} from '../shared/themes';
import type { StoreSettings } from '../shared/types';

function ThemeMiniPreview({ theme }: { theme: StoreThemeDefinition }) {
  const { swatches } = theme;
  return (
    <div
      className="overflow-hidden rounded-xl border border-black/10 p-2.5 shadow-xs"
      style={{ backgroundColor: swatches.bg }}
    >
      {/* Top Announcement Bar */}
      <div
        className="mb-1.5 flex items-center justify-between rounded px-2 py-1"
        style={{ backgroundColor: swatches.header }}
      >
        <span className="h-1 w-14 rounded-full bg-white/80" />
        <span
          className="h-1.5 w-6 rounded-full"
          style={{ backgroundColor: swatches.accent }}
        />
      </div>

      {/* Navigation Header */}
      <div
        className="mb-2 flex items-center justify-between rounded-md border border-black/8 px-2 py-1.5"
        style={{ backgroundColor: swatches.card }}
      >
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded" style={{ backgroundColor: swatches.header }} />
          <span className="h-1.5 w-12 rounded-full" style={{ backgroundColor: swatches.text }} />
        </div>
        <div className="flex items-center gap-1">
          <span className="h-2 w-6 rounded-full" style={{ backgroundColor: swatches.accent }} />
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: swatches.sale }} />
        </div>
      </div>

      {/* Hero Preview */}
      <div
        className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-black/6 p-2.5"
        style={{
          background: `linear-gradient(120deg, ${swatches.card} 42%, ${swatches.secondary}66 100%)`,
        }}
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: swatches.sale }} />
            <span className="h-1 w-10 rounded-full" style={{ backgroundColor: swatches.accent }} />
          </div>
          <span className="block h-2.5 w-24 rounded-full" style={{ backgroundColor: swatches.text }} />
          <span className="block h-1.5 w-16 rounded-full opacity-30" style={{ backgroundColor: swatches.text }} />
          <span
            className="inline-block h-3.5 w-14 rounded-full"
            style={{ backgroundColor: swatches.accent }}
          />
        </div>
        <div
          className="h-12 w-12 shrink-0 rounded-lg border border-black/8"
          style={{
            background: `linear-gradient(135deg, ${swatches.header} 0%, ${swatches.accent} 60%, ${swatches.secondary} 100%)`,
          }}
        />
      </div>

      {/* Product Grid Row */}
      <div className="mb-2 grid grid-cols-3 gap-1.5">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="rounded-md border border-black/8 p-1.5"
            style={{ backgroundColor: swatches.card }}
          >
            <div className="relative mb-1.5 h-6 w-full rounded bg-black/5">
              <span
                className="absolute left-1 top-1 h-1.5 w-4 rounded-sm"
                style={{ backgroundColor: swatches.sale }}
              />
            </div>
            <span className="mb-1 block h-1 w-4/5 rounded-full opacity-60" style={{ backgroundColor: swatches.text }} />
            <span
              className="block h-2 w-full rounded-full"
              style={{ backgroundColor: swatches.accent }}
            />
          </div>
        ))}
      </div>

      {/* Footer */}
      <div
        className="flex items-center justify-between rounded px-2 py-1.5"
        style={{ backgroundColor: swatches.footer }}
      >
        <span className="h-1 w-10 rounded-full bg-white/55" />
        <div className="flex items-center gap-1">
          <span className="h-1 w-4 rounded-full" style={{ backgroundColor: swatches.secondary }} />
          <span className="h-1 w-6 rounded-full" style={{ backgroundColor: swatches.accent }} />
        </div>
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
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const t = getThemeById(settings.activeThemeId);
    setSelectedId(t.id);
    syncThemeFavicon(t.id);
  }, [settings.activeThemeId]);

  const selectedTheme = getThemeById(selectedId);
  const isDirty = selectedTheme.id !== savedTheme.id;

  const applyTheme = async (themeId: StoreThemeId, openStoreAfter = false) => {
    setSaving(true);
    try {
      const payload = {
        ...settings,
        activeThemeId: themeId,
      };
      await apiFetch('/api/admin/settings', { method: 'PUT', body: JSON.stringify(payload) }, token);
      document.documentElement.dataset.theme = themeId;
      syncThemeFavicon(themeId);
      try {
        localStorage.setItem(THEME_CACHE_KEY, themeId);
      } catch {
        // Ignore storage errors
      }
      const next = getThemeById(themeId);
      notify(`"${next.name}" theme is now live across the whole website.`);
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
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF8DC] px-3 py-1 text-[11px] font-black text-[#0A0A0A] ring-1 ring-[#FFC107]">
              <Palette className="h-3.5 w-3.5 text-[#B88400]" />
              {STORE_THEMES.length} Full-Site Color Themes
            </div>
            <h2 className="mt-2 text-xl font-extrabold text-slate-900 sm:text-2xl">
              Website Color Themes
            </h2>
            <p className="mt-1 max-w-2xl text-xs text-slate-600 sm:text-sm">
              Includes your default theme plus all <strong>6 exact color themes</strong> from your
              palette guide. Click any theme and press <strong>Save &amp; Apply</strong> to recolor
              the announcement bar, header, hero, product cards, buttons, badges, checkout &amp;
              footer.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => applyTheme(DEFAULT_THEME_ID)}
              disabled={saving || savedTheme.id === DEFAULT_THEME_ID}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Default
            </button>
            <button
              type="button"
              onClick={() => applyTheme(selectedTheme.id, false)}
              disabled={saving || !isDirty}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#0A0A0A] px-4 text-xs font-bold text-white shadow-xs hover:bg-black/85 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5 text-[#FFC107]" />
              )}
              {isDirty ? `Save & Apply "${selectedTheme.name}"` : 'Already Live'}
            </button>
            <button
              type="button"
              onClick={() => (isDirty ? applyTheme(selectedTheme.id, true) : onPreviewStore())}
              disabled={saving}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#FFC107] px-3.5 text-xs font-black text-[#0A0A0A] hover:bg-[#ffca28] disabled:opacity-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {isDirty ? 'Apply & View Site' : 'View Live Site'}
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
          <span className="font-semibold text-slate-500">Currently Live:</span>
          <span className="inline-flex items-center gap-1.5 font-extrabold text-slate-900">
            <span
              className="h-2.5 w-2.5 rounded-full border border-black/15"
              style={{ backgroundColor: savedTheme.swatches.accent }}
            />
            {savedTheme.name}
          </span>
          <span className="text-slate-300">·</span>
          <span className="text-slate-600">{savedTheme.tagline}</span>
        </div>
      </div>

      {/* All 7 Theme Cards (Default + 6 PDF Palettes) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {STORE_THEMES.map((theme) => {
          const isSelected = theme.id === selectedTheme.id;
          const isLive = theme.id === savedTheme.id;
          const swatchList = [
            { label: 'Header', hex: theme.swatches.header },
            { label: 'Footer', hex: theme.swatches.footer },
            { label: 'Accent', hex: theme.swatches.accent },
            { label: 'Secondary', hex: theme.swatches.secondary },
            { label: 'Background', hex: theme.swatches.bg },
            { label: 'Sale', hex: theme.swatches.sale },
          ];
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
              className={`flex cursor-pointer flex-col rounded-2xl border-2 bg-white p-4 text-left transition ${
                isSelected
                  ? 'border-[#0A0A0A] shadow-md ring-4 ring-[#FFC107]/25'
                  : 'border-slate-200 hover:border-slate-300 hover:shadow-xs'
              }`}
            >
              <ThemeMiniPreview theme={theme} />

              <div className="mt-3.5 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-extrabold text-slate-900">{theme.name}</h3>
                    {isLive && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        <Check className="h-3 w-3" />
                        Live
                      </span>
                    )}
                    {isSelected && !isLive && (
                      <span className="rounded-full bg-[#FFF8DC] px-2 py-0.5 text-[10px] font-bold text-[#0A0A0A] ring-1 ring-[#FFC107]">
                        Selected
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs font-semibold text-slate-500">{theme.tagline}</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {theme.description}
                  </p>
                </div>
              </div>

              {/* Exact HEX swatch chips */}
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {theme.paletteLabels.map((lbl) => (
                    <span
                      key={lbl}
                      className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700"
                    >
                      {lbl}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  {swatchList.map((sw) => (
                    <span
                      key={sw.label}
                      title={`${sw.label}: ${sw.hex}`}
                      className="h-5 w-5 rounded-full border border-slate-300 shadow-xs"
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                </div>
              </div>

              {/* Quick 1-click Apply button inside each card */}
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  disabled={saving || isLive}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedId(theme.id);
                    void applyTheme(theme.id, false);
                  }}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition disabled:opacity-60 ${
                    isLive
                      ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                      : 'text-white hover:opacity-90'
                  }`}
                  style={
                    isLive
                      ? undefined
                      : {
                          backgroundColor: theme.swatches.accent,
                          color: theme.swatches.buttonText,
                        }
                  }
                >
                  {isLive ? (
                    <>
                      <Check className="h-3.5 w-3.5" /> Active Theme
                    </>
                  ) : (
                    'Apply This Theme'
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
