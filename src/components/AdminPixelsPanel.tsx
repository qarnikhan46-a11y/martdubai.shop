import { useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Loader2,
  Plus,
  Radio,
  Save,
  ShieldCheck,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { extractPixelId, PIXEL_PLATFORM_META, type PixelPlatform } from '../shared/pixels';
import type { CustomPixelItem, PixelSettings, StoreSettings } from '../shared/types';

interface AdminPixelsPanelProps {
  settings: StoreSettings;
  token: string;
  onChanged: () => Promise<void> | void;
  notify: (msg: string, isError?: boolean) => void;
}

const PRIMARY_PLATFORMS: PixelPlatform[] = [
  'meta',
  'tiktok',
  'google',
  'gtm',
  'snapchat',
  'pinterest',
];

export function AdminPixelsPanel({
  settings,
  token,
  onChanged,
  notify,
}: AdminPixelsPanelProps) {
  const initialPixels = settings.pixels;

  const [rawCodes, setRawCodes] = useState<Record<PixelPlatform, string>>({
    meta: initialPixels?.meta?.pixelId || '',
    tiktok: initialPixels?.tiktok?.pixelId || '',
    google: initialPixels?.google?.pixelId || '',
    gtm: initialPixels?.gtm?.pixelId || '',
    snapchat: initialPixels?.snapchat?.pixelId || '',
    pinterest: initialPixels?.pinterest?.pixelId || '',
  });

  const [enabledFlags, setEnabledFlags] = useState<Record<PixelPlatform, boolean>>({
    meta: Boolean(initialPixels?.meta?.enabled),
    tiktok: Boolean(initialPixels?.tiktok?.enabled),
    google: Boolean(initialPixels?.google?.enabled),
    gtm: Boolean(initialPixels?.gtm?.enabled),
    snapchat: Boolean(initialPixels?.snapchat?.enabled),
    pinterest: Boolean(initialPixels?.pinterest?.enabled),
  });

  const [customList, setCustomList] = useState<
    Array<{ id: string; name: string; platform: PixelPlatform; rawCode: string; enabled: boolean }>
  >(() =>
    (initialPixels?.custom || []).map((c: CustomPixelItem) => ({
      id: c.id,
      name: c.name,
      platform: c.platform,
      rawCode: c.pixelId,
      enabled: c.enabled,
    })),
  );

  const [newName, setNewName] = useState('');
  const [newPlatform, setNewPlatform] = useState<PixelPlatform>('meta');
  const [newCode, setNewCode] = useState('');
  const [saving, setSaving] = useState(false);

  const handleCodeChange = (platform: PixelPlatform, value: string) => {
    setRawCodes((prev) => ({ ...prev, [platform]: value }));
    const parsed = extractPixelId(platform, value);
    // Auto-enable when user pastes a valid pixel code or ID
    if (parsed.valid && parsed.id) {
      setEnabledFlags((prev) => ({ ...prev, [platform]: true }));
    } else if (!value.trim()) {
      setEnabledFlags((prev) => ({ ...prev, [platform]: false }));
    }
  };

  const handleClearPlatform = (platform: PixelPlatform) => {
    setRawCodes((prev) => ({ ...prev, [platform]: '' }));
    setEnabledFlags((prev) => ({ ...prev, [platform]: false }));
  };

  const handleAddCustomPixel = () => {
    const cleanName = newName.trim();
    const cleanCode = newCode.trim();
    if (!cleanName) {
      notify('Please enter a label for the extra pixel (e.g. Second TikTok Ad Account).', true);
      return;
    }
    const parsed = extractPixelId(newPlatform, cleanCode);
    if (!parsed.valid || !parsed.id) {
      notify(parsed.error || 'Please paste a valid Pixel ID or script snippet.', true);
      return;
    }
    if (customList.length >= 15) {
      notify('Maximum 15 extra pixels allowed.', true);
      return;
    }
    setCustomList((prev) => [
      ...prev,
      {
        id: `px-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: cleanName,
        platform: newPlatform,
        rawCode: parsed.id!,
        enabled: true,
      },
    ]);
    setNewName('');
    setNewCode('');
  };

  const handleSave = async () => {
    // Client-side pre-check for crisp feedback
    for (const p of PRIMARY_PLATFORMS) {
      const code = rawCodes[p].trim();
      if (!code) continue;
      const check = extractPixelId(p, code);
      if (!check.valid || !check.id) {
        notify(`${PIXEL_PLATFORM_META[p].label}: ${check.error || 'Invalid pixel code.'}`, true);
        return;
      }
    }

    setSaving(true);
    try {
      const res = await apiFetch<{ settings: StoreSettings; pixels: PixelSettings }>(
        '/api/admin/pixels',
        {
          method: 'PUT',
          body: JSON.stringify({
            meta: { enabled: enabledFlags.meta, rawCode: rawCodes.meta },
            tiktok: { enabled: enabledFlags.tiktok, rawCode: rawCodes.tiktok },
            google: { enabled: enabledFlags.google, rawCode: rawCodes.google },
            gtm: { enabled: enabledFlags.gtm, rawCode: rawCodes.gtm },
            snapchat: { enabled: enabledFlags.snapchat, rawCode: rawCodes.snapchat },
            pinterest: { enabled: enabledFlags.pinterest, rawCode: rawCodes.pinterest },
            custom: customList.map((c) => ({
              id: c.id,
              name: c.name,
              platform: c.platform,
              rawCode: c.rawCode,
              enabled: c.enabled,
            })),
          }),
        },
        token,
      );

      // Replace textarea values with the clean extracted IDs returned from server
      setRawCodes({
        meta: res.pixels.meta.pixelId,
        tiktok: res.pixels.tiktok.pixelId,
        google: res.pixels.google.pixelId,
        gtm: res.pixels.gtm.pixelId,
        snapchat: res.pixels.snapchat.pixelId,
        pinterest: res.pixels.pinterest.pixelId,
      });
      setEnabledFlags({
        meta: res.pixels.meta.enabled,
        tiktok: res.pixels.tiktok.enabled,
        google: res.pixels.google.enabled,
        gtm: res.pixels.gtm.enabled,
        snapchat: res.pixels.snapchat.enabled,
        pinterest: res.pixels.pinterest.enabled,
      });
      setCustomList(
        res.pixels.custom.map((c) => ({
          id: c.id,
          name: c.name,
          platform: c.platform,
          rawCode: c.pixelId,
          enabled: c.enabled,
        })),
      );
      await onChanged();
      notify('Pixels saved & connected to your live store!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save pixels.', true);
    } finally {
      setSaving(false);
    }
  };

  const activeCount =
    PRIMARY_PLATFORMS.filter((p) => enabledFlags[p] && extractPixelId(p, rawCodes[p]).id).length +
    customList.filter((c) => c.enabled && c.rawCode.trim()).length;

  const newCodeCheck = newCode.trim() ? extractPixelId(newPlatform, newCode) : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Code2 className="h-5 w-5 text-slate-900" />
            <h2 className="text-lg font-extrabold text-slate-900">Marketing Pixels &amp; Tracking</h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                activeCount > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {activeCount} Connected
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Paste either your <strong>Pixel ID</strong> or the <strong>full &lt;script&gt; code</strong> from Facebook, TikTok, Google, Snapchat, or Pinterest. The ID is detected and connected automatically.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 text-sm font-bold text-[#FFC107] transition hover:bg-slate-800 disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save &amp; Connect Pixels
        </button>
      </div>

      {/* Info Strip */}
      <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
        <div>
          <strong>Automatic E-Commerce Events Enabled:</strong> Once connected, your storefront loads the official vendor SDK and sends{' '}
          <span className="font-semibold">PageView</span>, <span className="font-semibold">ViewContent</span>,{' '}
          <span className="font-semibold">AddToCart</span>, <span className="font-semibold">InitiateCheckout</span>, and{' '}
          <span className="font-semibold">Purchase (AED total &amp; Order #)</span> automatically — with strict ID-only sanitization for store security.
        </div>
      </div>

      {/* Primary Platform Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {PRIMARY_PLATFORMS.map((platform) => {
          const meta = PIXEL_PLATFORM_META[platform];
          const value = rawCodes[platform];
          const parsed = value.trim() ? extractPixelId(platform, value) : null;
          const isConnected = Boolean(enabledFlags[platform] && parsed?.valid && parsed.id);

          return (
            <div
              key={platform}
              className={`rounded-xl border bg-white p-4 transition ${
                isConnected ? 'border-emerald-300 shadow-sm' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-black"
                    style={{
                      backgroundColor: meta.color,
                      color: platform === 'snapchat' ? '#000000' : '#FFFFFF',
                    }}
                  >
                    {meta.shortLabel.slice(0, 2).toUpperCase()}
                  </span>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">{meta.label}</h3>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      {isConnected ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                          <Radio className="h-3 w-3" /> Active: {parsed?.id}
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-slate-400">Not connected</span>
                      )}
                    </div>
                  </div>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={enabledFlags[platform]}
                    disabled={!value.trim()}
                    onChange={(e) =>
                      setEnabledFlags((prev) => ({ ...prev, [platform]: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-slate-300 accent-slate-900"
                  />
                  <span className="text-xs font-bold text-slate-700">
                    {enabledFlags[platform] ? 'On' : 'Off'}
                  </span>
                </label>
              </div>

              <div className="mt-3">
                <textarea
                  rows={3}
                  value={value}
                  onChange={(e) => handleCodeChange(platform, e.target.value)}
                  placeholder={meta.placeholder}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 outline-none transition focus:border-slate-900 focus:bg-white"
                />
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="min-w-0 flex-1">
                  {parsed && !parsed.valid && (
                    <span className="inline-flex items-center gap-1 font-semibold text-red-600">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {parsed.error}
                    </span>
                  )}
                  {parsed?.valid && parsed.id && (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      Detected ID: <code className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono font-bold">{parsed.id}</code>
                    </span>
                  )}
                  {!parsed && <span className="text-slate-500">{meta.helpText}</span>}
                </div>
                {value.trim() && (
                  <button
                    type="button"
                    onClick={() => handleClearPlatform(platform)}
                    className="shrink-0 font-bold text-slate-400 transition hover:text-red-600"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Additional / Extra Pixels */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">Additional / Backup Pixels</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Need a second Facebook, TikTok, Google, Snapchat, or Pinterest pixel? Add as many as you want (up to 15).
            </p>
          </div>
          <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
            {customList.length} / 15
          </span>
        </div>

        {/* Add form */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-12">
          <div className="sm:col-span-3">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Label (e.g. Agency Meta Pixel)"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium outline-none focus:border-slate-900"
            />
          </div>
          <div className="sm:col-span-3">
            <select
              value={newPlatform}
              onChange={(e) => setNewPlatform(e.target.value as PixelPlatform)}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold outline-none focus:border-slate-900"
            >
              {PRIMARY_PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {PIXEL_PLATFORM_META[p].label}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-4">
            <input
              type="text"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              placeholder="Paste Pixel ID or <script> snippet"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs outline-none focus:border-slate-900"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="button"
              onClick={handleAddCustomPixel}
              className="inline-flex h-9 w-full items-center justify-center gap-1 rounded-lg bg-[#FFC107] px-3 text-xs font-extrabold text-black transition hover:bg-[#e5ad00]"
            >
              <Plus className="h-4 w-4" /> Add
            </button>
          </div>
          {newCodeCheck && (
            <div className="sm:col-span-12 text-[11px]">
              {newCodeCheck.valid && newCodeCheck.id ? (
                <span className="font-semibold text-emerald-700">
                  Detected {PIXEL_PLATFORM_META[newPlatform].shortLabel} ID: <code>{newCodeCheck.id}</code>
                </span>
              ) : (
                <span className="font-semibold text-red-600">{newCodeCheck.error}</span>
              )}
            </div>
          )}
        </div>

        {/* List of extra pixels */}
        {customList.length > 0 && (
          <div className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
            {customList.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    onChange={(e) =>
                      setCustomList((prev) =>
                        prev.map((x) => (x.id === item.id ? { ...x, enabled: e.target.checked } : x)),
                      )
                    }
                    className="h-4 w-4 accent-slate-900"
                  />
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                    {PIXEL_PLATFORM_META[item.platform].shortLabel}
                  </span>
                  <span className="truncate font-bold text-slate-900">{item.name}</span>
                  <code className="truncate rounded bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                    {item.rawCode}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => setCustomList((prev) => prev.filter((x) => x.id !== item.id))}
                  aria-label={`Remove ${item.name}`}
                  className="rounded p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Save Button */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-slate-900 px-6 text-sm font-bold text-[#FFC107] transition hover:bg-slate-800 disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save &amp; Connect Pixels
        </button>
      </div>
    </div>
  );
}
