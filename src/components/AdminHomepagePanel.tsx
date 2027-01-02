import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Save,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_HOMEPAGE_CONTENT,
  resolveHomepageContent,
  resolvePolicyPages,
  resolveSocialLinks,
} from '../data/homepageDefaults';
import { apiFetch, uploadImageFile, type ImageUploadOptions } from '../lib/api';
import {
  formatAED,
  type Banner,
  type HomepageContentConfig,
  type NewsletterSubscriber,
  type PolicyPagesConfig,
  type Product,
  type SocialLinksConfig,
  type StoreSettings,
} from '../shared/types';
import { ImageDropZone } from './ImageDropZone';

const BANNER_LINK_PRESETS = [
  { label: 'All Products', href: '#all-products' },
  { label: 'Home Decor', href: '/products?category=home-decor-accessories' },
  { label: 'Car Gear', href: '/products?category=car-bike-accessories' },
  { label: 'Electronics', href: '/products?category=electronics-appliances' },
  { label: 'Health & Beauty', href: '/products?category=health-beauty' },
];

interface BannerFormState {
  id: number | null;
  badgeText: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaLink: string;
  imageUrl: string;
  bgColor: string;
  isActive: boolean;
  sortOrder: number;
}

function emptyBannerForm(nextSortOrder: number): BannerFormState {
  return {
    id: null,
    badgeText: 'MART DUBAI.SHOP',
    title: '',
    subtitle: '',
    ctaLabel: 'Shop Now',
    ctaLink: '#all-products',
    imageUrl: '',
    bgColor: '#0A0A0A',
    isActive: true,
    sortOrder: nextSortOrder,
  };
}

export function AdminHomepagePanel({
  settings,
  banners,
  products,
  token,
  onChanged,
  notify,
  initialTab = 'banners',
}: {
  settings: StoreSettings;
  banners: Banner[];
  products: Product[];
  token: string;
  onChanged: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
  initialTab?: 'banners' | 'featured' | 'content' | 'social' | 'newsletter';
}) {
  const [sectionTab, setSectionTab] = useState<'banners' | 'featured' | 'content' | 'social' | 'newsletter'>(initialTab);
  const [spotlightQuery, setSpotlightQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const handleImageUpload = async (
    key: string,
    files: FileList | File[],
    onUrl: (url: string) => void,
    options?: ImageUploadOptions,
  ) => {
    const file = Array.from(files)[0];
    if (!file) return;
    setUploadingKey(key);
    try {
      const url = await uploadImageFile(file, token, options);
      onUrl(url);
      notify('Image uploaded.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Image upload failed.', true);
    } finally {
      setUploadingKey(null);
    }
  };

  // Single Homepage Featured Spotlight Product
  const [spotlightId, setSpotlightId] = useState<string>(String(settings.featuredProductIds?.[0] || ''));

  // Homepage editable content
  const [content, setContent] = useState<HomepageContentConfig>(() => resolveHomepageContent(settings));
  const [social, setSocial] = useState<SocialLinksConfig>(() => resolveSocialLinks(settings));
  const [policies, setPolicies] = useState<PolicyPagesConfig>(() => resolvePolicyPages(settings));

  // Sorted real Firestore banners
  const sortedBanners = useMemo(
    () => [...(banners || [])].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || a.id - b.id),
    [banners],
  );
  const activeCustomBanners = useMemo(
    () => sortedBanners.filter((b) => b.isActive !== false && (b.title?.trim() || b.imageUrl?.trim())),
    [sortedBanners],
  );

  // Banner add/edit form
  const [banForm, setBanForm] = useState<BannerFormState>(() => emptyBannerForm(sortedBanners.length));

  // Newsletter subscribers
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [subsLoading, setSubsLoading] = useState(false);

  useEffect(() => {
    setSpotlightId(String(settings.featuredProductIds?.[0] || ''));
    setContent(resolveHomepageContent(settings));
    setSocial(resolveSocialLinks(settings));
    setPolicies(resolvePolicyPages(settings));
  }, [settings]);

  const loadSubscribers = useCallback(async () => {
    setSubsLoading(true);
    try {
      const res = await apiFetch<{ subscribers: NewsletterSubscriber[] }>('/api/admin/newsletter', {}, token);
      setSubscribers(Array.isArray(res.subscribers) ? res.subscribers : []);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load subscribers.', true);
    } finally {
      setSubsLoading(false);
    }
  }, [token, notify]);

  useEffect(() => {
    if (sectionTab === 'newsletter') loadSubscribers();
  }, [sectionTab, loadSubscribers]);

  const saveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = banForm.title.trim();
    if (!title && !banForm.imageUrl.trim()) {
      notify('Please upload a banner image or enter a heading.', true);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        badgeText: banForm.badgeText.trim(),
        title: title || 'Featured Collection',
        subtitle: banForm.subtitle.trim(),
        ctaLabel: banForm.ctaLabel.trim() || 'Shop Now',
        ctaLink: banForm.ctaLink.trim() || '#all-products',
        imageUrl: banForm.imageUrl.trim(),
        bgColor: banForm.bgColor || '#0A0A0A',
        isActive: banForm.isActive,
        sortOrder: banForm.id !== null ? banForm.sortOrder : sortedBanners.length,
      };
      if (banForm.id !== null) {
        await apiFetch(`/api/admin/banners/${banForm.id}`, { method: 'PUT', body: JSON.stringify(payload) }, token);
        notify('Banner updated.');
      } else {
        await apiFetch('/api/admin/banners', { method: 'POST', body: JSON.stringify(payload) }, token);
        notify('Custom banner added to homepage.');
      }
      setBanForm(emptyBannerForm(sortedBanners.length + (banForm.id === null ? 1 : 0)));
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save banner.', true);
    } finally {
      setSaving(false);
    }
  };

  const editBanner = (b: Banner) => {
    setBanForm({
      id: b.id,
      badgeText: b.badgeText || '',
      title: b.title || '',
      subtitle: b.subtitle || '',
      ctaLabel: b.ctaLabel || 'Shop Now',
      ctaLink: b.ctaLink || '#all-products',
      imageUrl: b.imageUrl || '',
      bgColor: b.bgColor || '#0A0A0A',
      isActive: b.isActive !== false,
      sortOrder: b.sortOrder ?? 0,
    });
    setConfirmDeleteId(null);
  };

  const toggleBannerActive = async (b: Banner) => {
    setSaving(true);
    try {
      await apiFetch(
        `/api/admin/banners/${b.id}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            badgeText: b.badgeText || '',
            title: b.title || 'Featured Collection',
            subtitle: b.subtitle || '',
            ctaLabel: b.ctaLabel || 'Shop Now',
            ctaLink: b.ctaLink || '#all-products',
            imageUrl: b.imageUrl || '',
            bgColor: b.bgColor || '#0A0A0A',
            isActive: b.isActive === false,
            sortOrder: b.sortOrder ?? 0,
          }),
        },
        token,
      );
      await onChanged();
      notify(b.isActive === false ? 'Banner enabled.' : 'Banner hidden.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update banner.', true);
    } finally {
      setSaving(false);
    }
  };

  const moveBanner = async (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= sortedBanners.length) return;
    const current = sortedBanners[idx];
    const neighbor = sortedBanners[targetIdx];
    setSaving(true);
    try {
      await Promise.all([
        apiFetch(
          `/api/admin/banners/${current.id}`,
          {
            method: 'PUT',
            body: JSON.stringify({ ...current, sortOrder: targetIdx }),
          },
          token,
        ),
        apiFetch(
          `/api/admin/banners/${neighbor.id}`,
          {
            method: 'PUT',
            body: JSON.stringify({ ...neighbor, sortOrder: idx }),
          },
          token,
        ),
      ]);
      await onChanged();
      notify('Banner order updated.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to reorder banners.', true);
    } finally {
      setSaving(false);
    }
  };

  const deleteBanner = async (id: number) => {
    setSaving(true);
    try {
      await apiFetch(`/api/admin/banners/${id}`, { method: 'DELETE' }, token);
      setConfirmDeleteId(null);
      if (banForm.id === id) {
        setBanForm(emptyBannerForm(Math.max(0, sortedBanners.length - 1)));
      }
      await onChanged();
      notify('Banner deleted.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete banner.', true);
    } finally {
      setSaving(false);
    }
  };

  const saveSpotlightProduct = async () => {
    setSaving(true);
    try {
      const id = Number(spotlightId);
      const productIds = Number.isFinite(id) && id > 0 ? [id] : [];
      await apiFetch(
        '/api/admin/featured-products',
        { method: 'PUT', body: JSON.stringify({ productIds }) },
        token,
      );
      await onChanged();
      notify('Featured Spotlight product saved.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save spotlight product.', true);
    } finally {
      setSaving(false);
    }
  };

  const saveContentAndPolicies = async () => {
    setSaving(true);
    try {
      await apiFetch(
        '/api/admin/settings',
        {
          method: 'PUT',
          body: JSON.stringify({
            homepageContent: content,
            socialLinks: social,
            policyPages: policies,
          }),
        },
        token,
      );
      await onChanged();
      notify('Homepage content & footer saved.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', true);
    } finally {
      setSaving(false);
    }
  };

  const deleteSubscriber = async (id: string) => {
    try {
      await apiFetch(`/api/admin/newsletter/${id}`, { method: 'DELETE' }, token);
      setSubscribers((prev) => prev.filter((s) => s.id !== id));
      notify('Subscriber removed.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', true);
    }
  };

  const exportCsv = () => {
    const rows = [
      ['Email', 'Subscribed At'],
      ...subscribers.map((s) => [s.email, new Date(s.createdAt).toISOString()]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mart-dubai-newsletter.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeProducts = products.filter((p) => p.status === 'active');

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Banners &amp; Homepage</h2>
        <p className="text-sm text-slate-500">
          Upload custom hero banners, pick your Spotlight Product, edit homepage text, policies &amp; newsletter subscribers.
        </p>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'banners' as const, label: 'Hero Banners' },
          { id: 'featured' as const, label: 'Spotlight Product' },
          { id: 'content' as const, label: 'Why Us, Story & Journey' },
          { id: 'social' as const, label: 'Social & Policies' },
          { id: 'newsletter' as const, label: 'Newsletter Subscribers' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSectionTab(t.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              sectionTab === t.id
                ? 'bg-[#0A0A0A] text-[#FFC107] shadow-xs'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. HERO BANNERS UPLOAD & MANAGER */}
      {sectionTab === 'banners' && (
        <div className="space-y-5">
          {/* Live storefront status indicator */}
          <div
            className={`flex flex-wrap items-start gap-3 rounded-xl border p-4 text-xs ${
              activeCustomBanners.length > 0
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-amber-200 bg-amber-50 text-amber-950'
            }`}
          >
            <CheckCircle2
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                activeCustomBanners.length > 0 ? 'text-emerald-600' : 'text-amber-600'
              }`}
            />
            <div className="space-y-0.5">
              {activeCustomBanners.length > 0 ? (
                <>
                  <p className="font-bold">
                    Live now: {activeCustomBanners.length} custom uploaded banner
                    {activeCustomBanners.length === 1 ? '' : 's'}
                  </p>
                  <p className="opacity-85">
                    Disable or delete all custom banners anytime to automatically restore the 4 built-in storefront banners.
                  </p>
                </>
              ) : (
                <>
                  <p className="font-bold">Live now: 4 built-in storefront banners</p>
                  <p className="opacity-85">
                    Your current homepage banners are active and look great. Upload your own banner(s) below whenever you want to replace them.
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Add / Edit Banner Form */}
          <form onSubmit={saveBanner} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {banForm.id !== null ? 'Edit Custom Banner' : 'Upload New Banner'}
                </h3>
                <p className="text-xs text-slate-500">
                  Recommended landscape size (16:9 or wider). Images are automatically optimized for fast loading.
                </p>
              </div>
              {banForm.id !== null && (
                <button
                  type="button"
                  onClick={() => setBanForm(emptyBannerForm(sortedBanners.length))}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <X className="h-3.5 w-3.5" /> Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Left: Image Upload */}
              <div className="space-y-2.5 lg:col-span-5">
                <p className="text-xs font-semibold text-slate-700">Banner Image</p>
                <ImageDropZone
                  uploading={uploadingKey === 'custom-banner'}
                  label="Drop banner image or click to upload"
                  onFiles={(files) =>
                    handleImageUpload(
                      'custom-banner',
                      files,
                      (url) => setBanForm((prev) => ({ ...prev, imageUrl: url })),
                      { maxSide: 1280, maxChars: 180_000, quality: 0.78 },
                    )
                  }
                />
                <label className="block text-[11px] font-semibold text-slate-600">
                  Or paste image URL (HTTPS)
                  <input
                    value={banForm.imageUrl.startsWith('data:') ? '' : banForm.imageUrl}
                    onChange={(e) => setBanForm((prev) => ({ ...prev, imageUrl: e.target.value }))}
                    placeholder={
                      banForm.imageUrl.startsWith('data:')
                        ? 'Uploaded image attached (paste URL to replace)'
                        : 'https://example.com/banner.jpg'
                    }
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs"
                  />
                </label>

                {banForm.imageUrl ? (
                  <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                    <img
                      src={banForm.imageUrl}
                      alt={banForm.title || 'Banner preview'}
                      className="h-32 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setBanForm((prev) => ({ ...prev, imageUrl: '' }))}
                      className="absolute right-2 top-2 inline-flex h-7 items-center gap-1 rounded-md bg-black/75 px-2 text-[11px] font-semibold text-white hover:bg-black"
                    >
                      <Trash2 className="h-3 w-3" /> Remove
                    </button>
                  </div>
                ) : (
                  <div className="flex h-24 items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-400">
                    <ImageIcon className="h-4 w-4" />
                    No image selected yet
                  </div>
                )}
              </div>

              {/* Right: Text & Link Fields */}
              <div className="space-y-3 lg:col-span-7">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Heading *
                    <input
                      value={banForm.title}
                      onChange={(e) => setBanForm((prev) => ({ ...prev, title: e.target.value }))}
                      placeholder="e.g. Dubai Summer Sale"
                      className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Top Badge Text
                    <input
                      value={banForm.badgeText}
                      onChange={(e) => setBanForm((prev) => ({ ...prev, badgeText: e.target.value }))}
                      placeholder="e.g. MART DUBAI.SHOP"
                      className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
                    />
                  </label>
                </div>

                <label className="block text-xs font-semibold text-slate-700">
                  Subtitle / Description
                  <textarea
                    rows={2}
                    value={banForm.subtitle}
                    onChange={(e) => setBanForm((prev) => ({ ...prev, subtitle: e.target.value }))}
                    placeholder="Fast 3–5 day delivery across all 7 Emirates with Cash on Delivery."
                    className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm"
                  />
                </label>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Button Text
                    <input
                      value={banForm.ctaLabel}
                      onChange={(e) => setBanForm((prev) => ({ ...prev, ctaLabel: e.target.value }))}
                      placeholder="Shop Now"
                      className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Button Link
                    <input
                      value={banForm.ctaLink}
                      onChange={(e) => setBanForm((prev) => ({ ...prev, ctaLink: e.target.value }))}
                      placeholder="#all-products or /products?category=..."
                      className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-500">Quick link:</span>
                  {BANNER_LINK_PRESETS.map((preset) => (
                    <button
                      key={preset.href}
                      type="button"
                      onClick={() => setBanForm((prev) => ({ ...prev, ctaLink: preset.href }))}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <label className="inline-flex items-center gap-2 pt-1 text-xs font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={banForm.isActive}
                    onChange={(e) => setBanForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                  />
                  Show this banner on the homepage
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              <button
                type="submit"
                disabled={saving || uploadingKey === 'custom-banner'}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0A0A0A] px-5 text-xs font-bold text-[#FFC107] hover:bg-black/85 disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : banForm.id !== null ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {banForm.id !== null ? 'Update Banner' : 'Add Banner'}
              </button>
            </div>
          </form>

          {/* Uploaded Banners List */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Your Uploaded Banners ({sortedBanners.length})
              </h3>
            </div>

            {sortedBanners.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-xs text-slate-500">
                No custom banners uploaded yet. The 4 built-in storefront banners are currently live on your homepage.
              </div>
            ) : (
              <div className="space-y-2.5">
                {sortedBanners.map((b, idx) => (
                  <div
                    key={b.id}
                    className={`flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center ${
                      b.isActive !== false
                        ? 'border-slate-200 bg-white'
                        : 'border-slate-200 bg-slate-50 opacity-75'
                    }`}
                  >
                    <div className="h-20 w-full shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 sm:h-16 sm:w-28">
                      {b.imageUrl ? (
                        <img src={b.imageUrl} alt={b.title} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px] font-semibold text-slate-400">
                          Default visual
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          #{idx + 1} · {b.title}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            b.isActive !== false
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {b.isActive !== false ? 'Active' : 'Hidden'}
                        </span>
                      </div>
                      {b.subtitle && (
                        <p className="truncate text-[11px] text-slate-500">{b.subtitle}</p>
                      )}
                      <p className="truncate text-[11px] text-slate-400">
                        Button: {b.ctaLabel || 'Shop Now'} → {b.ctaLink || '#all-products'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        disabled={saving || idx === 0}
                        onClick={() => moveBanner(idx, -1)}
                        title="Move up"
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-35"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={saving || idx === sortedBanners.length - 1}
                        onClick={() => moveBanner(idx, 1)}
                        title="Move down"
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-35"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => toggleBannerActive(b)}
                        title={b.isActive !== false ? 'Hide banner' : 'Show banner'}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                      >
                        {b.isActive !== false ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => editBanner(b)}
                        title="Edit banner"
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      {confirmDeleteId === b.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => deleteBanner(b.id)}
                            className="rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-red-700"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] font-semibold text-slate-600"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => setConfirmDeleteId(b.id)}
                          title="Delete banner"
                          className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. LIVE FEATURED SPOTLIGHT PRODUCT */}
      {sectionTab === 'featured' && (() => {
        const chosen = activeProducts.find((p) => String(p.id) === spotlightId);
        const liveFallback =
          activeProducts.find((p) => p.id === (settings.featuredProductIds?.[0] ?? 1039)) ||
          activeProducts.find((p) => p.id === 1039) ||
          activeProducts[0];
        const previewProduct = chosen || liveFallback;
        const q = spotlightQuery.trim().toLowerCase();
        const filteredSpotProducts = q
          ? activeProducts.filter((p) =>
              `${p.title} ${p.sku || ''} ${p.categoryName || ''}`.toLowerCase().includes(q),
            )
          : activeProducts;

        return (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <Star className="h-4 w-4 fill-current text-[#FFC107]" />
                  Homepage Spotlight Product
                </h3>
                <p className="text-xs text-slate-500">
                  Choose which product appears in the main featured spotlight section on your homepage. Changes go live immediately after saving.
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={saveSpotlightProduct}
                className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-[#0A0A0A] px-5 text-xs font-bold text-[#FFC107] hover:bg-black/85 disabled:opacity-50 sm:text-sm"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Spotlight Product
              </button>
            </div>

            {previewProduct && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#FFC107]/45 bg-amber-50/60 p-3.5">
                {previewProduct.images[0]?.url && (
                  <img
                    src={previewProduct.images[0].url}
                    alt={previewProduct.title}
                    className="h-14 w-14 shrink-0 rounded-lg object-cover ring-1 ring-black/10"
                    referrerPolicy="no-referrer"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <span className="inline-flex rounded bg-[#0A0A0A] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#FFC107]">
                    {chosen ? 'Selected for Homepage' : 'Auto-Fallback (Default)'}
                  </span>
                  <p className="mt-1 truncate text-sm font-bold text-slate-900">{previewProduct.title}</p>
                  <p className="text-xs font-semibold text-slate-600">
                    {formatAED(previewProduct.effectivePriceFils)}
                    {previewProduct.categoryName ? ` · ${previewProduct.categoryName}` : ''}
                  </p>
                </div>
                {chosen && (
                  <button
                    type="button"
                    onClick={() => setSpotlightId('')}
                    className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    Clear
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <label className="block text-xs font-bold text-slate-800">
                Quick Dropdown
                <select
                  value={spotlightId}
                  onChange={(e) => setSpotlightId(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="">— Auto-select default product —</option>
                  {activeProducts.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.title} ({formatAED(p.effectivePriceFils)})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-bold text-slate-800">
                Search Products
                <div className="relative mt-1.5">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    value={spotlightQuery}
                    onChange={(e) => setSpotlightQuery(e.target.value)}
                    placeholder="Search by title, SKU, or category..."
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm font-normal text-slate-900"
                  />
                </div>
              </label>
            </div>

            <div className="max-h-[340px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3">
              {filteredSpotProducts.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">No active products match your search.</p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredSpotProducts.map((p) => {
                    const isPicked = String(p.id) === spotlightId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSpotlightId(String(p.id))}
                        className={`flex items-center gap-2.5 rounded-lg border p-2 text-left transition ${
                          isPicked
                            ? 'border-[#0A0A0A] bg-white ring-2 ring-[#FFC107]'
                            : 'border-slate-200 bg-white hover:border-slate-400'
                        }`}
                      >
                        {p.images[0]?.url ? (
                          <img
                            src={p.images[0].url}
                            alt={p.title}
                            className="h-11 w-11 shrink-0 rounded-md object-cover bg-slate-100"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[10px] font-bold text-slate-400">
                            Img
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-slate-900">{p.title}</p>
                          <p className="truncate text-[11px] font-semibold text-slate-500">
                            {formatAED(p.effectivePriceFils)}
                          </p>
                        </div>
                        {isPicked && (
                          <span className="shrink-0 rounded-full bg-[#FFC107] px-2 py-0.5 text-[10px] font-black text-[#0A0A0A]">
                            Picked
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* 3. WHY CHOOSE US, STORY & JOURNEY */}
      {sectionTab === 'content' && (
        <div className="space-y-5">
          {/* Why Choose Us */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-900">Why Choose Us &amp; Comparison Table</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-700">
                Heading
                <input
                  value={content.whyHeading}
                  onChange={(e) => setContent({ ...content, whyHeading: e.target.value })}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                CTA Button Label
                <input
                  value={content.whyCtaLabel}
                  onChange={(e) => setContent({ ...content, whyCtaLabel: e.target.value })}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </label>
            </div>
            <label className="block text-xs font-semibold text-slate-700">
              Description
              <textarea
                rows={2}
                value={content.whyDescription}
                onChange={(e) => setContent({ ...content, whyDescription: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm"
              />
            </label>
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700">Comparison Rows</p>
              {content.whyRows.map((row, idx) => (
                <div key={idx} className="flex flex-wrap items-center gap-2">
                  <input
                    value={row.feature}
                    onChange={(e) => {
                      const next = [...content.whyRows];
                      next[idx] = { ...row, feature: e.target.value };
                      setContent({ ...content, whyRows: next });
                    }}
                    className="h-9 min-w-[200px] flex-1 rounded-lg border border-slate-300 px-3 text-xs"
                  />
                  <label className="flex items-center gap-1 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={row.ours}
                      onChange={(e) => {
                        const next = [...content.whyRows];
                        next[idx] = { ...row, ours: e.target.checked };
                        setContent({ ...content, whyRows: next });
                      }}
                    />
                    Us
                  </label>
                  <label className="flex items-center gap-1 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={row.others}
                      onChange={(e) => {
                        const next = [...content.whyRows];
                        next[idx] = { ...row, others: e.target.checked };
                        setContent({ ...content, whyRows: next });
                      }}
                    />
                    Others
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setContent({
                        ...content,
                        whyRows: content.whyRows.filter((_, i) => i !== idx),
                      })
                    }
                    className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setContent({
                    ...content,
                    whyRows: [...content.whyRows, { feature: 'New benefit', ours: true, others: false }],
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-900 underline hover:text-black/70"
              >
                <Plus className="h-3.5 w-3.5" /> Add Row
              </button>
            </div>
          </div>

          {/* Our Story */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-900">Our Story</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-700">
                Heading
                <input
                  value={content.storyHeading}
                  onChange={(e) => setContent({ ...content, storyHeading: e.target.value })}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Italic Highlight
                <input
                  value={content.storyHighlight}
                  onChange={(e) => setContent({ ...content, storyHighlight: e.target.value })}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </label>
            </div>
            <label className="block text-xs font-semibold text-slate-700">
              Story Text
              <textarea
                rows={3}
                value={content.storyBody}
                onChange={(e) => setContent({ ...content, storyBody: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm"
              />
            </label>
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Story Visual Image URL
                <input
                  value={content.storyImageUrl}
                  onChange={(e) => setContent({ ...content, storyImageUrl: e.target.value })}
                  placeholder="https://... or drop image below"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs"
                />
              </label>
              <ImageDropZone
                compact
                uploading={uploadingKey === 'story'}
                label="Drop story image or click to browse"
                onFiles={(files) =>
                  handleImageUpload(
                    'story',
                    files,
                    (url) => setContent({ ...content, storyImageUrl: url }),
                    { maxSide: 960, maxChars: 170_000, quality: 0.74 },
                  )
                }
              />
              {content.storyImageUrl && (
                <div className="flex flex-wrap items-end gap-3">
                  <img
                    src={content.storyImageUrl}
                    alt="Story visual"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = DEFAULT_HOMEPAGE_CONTENT.storyImageUrl;
                    }}
                    className="h-28 w-44 rounded-lg border border-slate-200 object-cover"
                  />
                  {content.storyImageUrl !== DEFAULT_HOMEPAGE_CONTENT.storyImageUrl && (
                    <button
                      type="button"
                      onClick={() => setContent({ ...content, storyImageUrl: '' })}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Use built-in image
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Our Journey */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-900">Our Journey &amp; Steps</h3>
            <label className="block text-xs font-semibold text-slate-700">
              Heading
              <input
                value={content.journeyHeading}
                onChange={(e) => setContent({ ...content, journeyHeading: e.target.value })}
                className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Description
              <textarea
                rows={2}
                value={content.journeyDescription}
                onChange={(e) => setContent({ ...content, journeyDescription: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm"
              />
            </label>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {content.journeySteps.map((st, idx) => (
                <div key={idx} className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <input
                    value={st.step}
                    onChange={(e) => {
                      const next = [...content.journeySteps];
                      next[idx] = { ...st, step: e.target.value };
                      setContent({ ...content, journeySteps: next });
                    }}
                    className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs font-bold"
                  />
                  <input
                    value={st.title}
                    onChange={(e) => {
                      const next = [...content.journeySteps];
                      next[idx] = { ...st, title: e.target.value };
                      setContent({ ...content, journeySteps: next });
                    }}
                    className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs"
                  />
                  <input
                    value={st.description}
                    onChange={(e) => {
                      const next = [...content.journeySteps];
                      next[idx] = { ...st, description: e.target.value };
                      setContent({ ...content, journeySteps: next });
                    }}
                    placeholder="Short description"
                    className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={saveContentAndPolicies}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0A0A0A] px-5 text-sm font-bold text-[#FFC107] hover:bg-black/85 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Homepage Content
          </button>
        </div>
      )}

      {/* 4. SOCIAL LINKS & POLICY PAGES */}
      {sectionTab === 'social' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-900">Footer Social Links</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(['facebook', 'instagram', 'youtube', 'tiktok', 'x'] as const).map((k) => (
                <label key={k} className="text-xs font-semibold capitalize text-slate-700">
                  {k === 'x' ? 'X (Twitter)' : k} URL
                  <input
                    value={social[k]}
                    onChange={(e) => setSocial({ ...social, [k]: e.target.value })}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-900">Footer Policy Pages</h3>
            {(['privacy', 'refund', 'shipping'] as const).map((k) => (
              <label key={k} className="block text-xs font-semibold capitalize text-slate-700">
                {k} Policy
                <textarea
                  rows={3}
                  value={policies[k]}
                  onChange={(e) => setPolicies({ ...policies, [k]: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm"
                />
              </label>
            ))}
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={saveContentAndPolicies}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0A0A0A] px-5 text-sm font-bold text-[#FFC107] hover:bg-black/85 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Social Links &amp; Policies
          </button>
        </div>
      )}

      {/* 5. NEWSLETTER SUBSCRIBERS */}
      {sectionTab === 'newsletter' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Mail className="h-4 w-4 text-slate-700" />
                Newsletter Subscribers ({subscribers.length})
              </h3>
              <p className="text-xs text-slate-500">
                Emails are stored securely (Admin-only access). Duplicate sign-ups are prevented automatically.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={loadSubscribers}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${subsLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                type="button"
                disabled={subscribers.length === 0}
                onClick={exportCsv}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0A0A0A] px-3 text-xs font-bold text-[#FFC107] hover:bg-black/85 disabled:opacity-45"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {subsLoading ? (
            <div className="flex items-center justify-center py-10 text-sm text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading subscribers...
            </div>
          ) : subscribers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500">
              No newsletter subscribers yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5">Email</th>
                    <th className="px-3 py-2.5">Subscribed</th>
                    <th className="px-3 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subscribers.map((s) => (
                    <tr key={s.id}>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">{s.email}</td>
                      <td className="px-3 py-2.5 text-slate-500">
                        {new Date(s.createdAt).toLocaleString('en-AE')}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => deleteSubscriber(s.id)}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
