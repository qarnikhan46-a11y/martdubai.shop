import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Download,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Save,
  Star,
  Trash2,
} from 'lucide-react';
import {
  resolveHomepageContent,
  resolvePolicyPages,
  resolveSocialLinks,
  resolveThreeBanners,
} from '../data/homepageDefaults';
import { apiFetch, uploadImageFile } from '../lib/api';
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

export function AdminHomepagePanel({
  settings,
  banners,
  products,
  token,
  onChanged,
  notify,
}: {
  settings: StoreSettings;
  banners: Banner[];
  products: Product[];
  token: string;
  onChanged: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [sectionTab, setSectionTab] = useState<'featured' | 'banners' | 'content' | 'social' | 'newsletter'>('featured');
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  const handleImageUpload = async (key: string, files: FileList | File[], onUrl: (url: string) => void) => {
    const file = Array.from(files)[0];
    if (!file) return;
    setUploadingKey(key);
    try {
      const url = await uploadImageFile(file, token);
      onUrl(url);
      notify('Image uploaded.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Image upload failed.', true);
    } finally {
      setUploadingKey(null);
    }
  };

  // Featured EXACTLY 2 slots
  const [slot1, setSlot1] = useState<string>(String(settings.featuredProductIds?.[0] || ''));
  const [slot2, setSlot2] = useState<string>(String(settings.featuredProductIds?.[1] || ''));

  // Homepage editable content
  const [content, setContent] = useState<HomepageContentConfig>(() => resolveHomepageContent(settings));
  const [social, setSocial] = useState<SocialLinksConfig>(() => resolveSocialLinks(settings));
  const [policies, setPolicies] = useState<PolicyPagesConfig>(() => resolvePolicyPages(settings));

  // 3 Banner slots
  const [bannerSlots, setBannerSlots] = useState<Banner[]>(() => resolveThreeBanners(banners));

  // Newsletter subscribers
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [subsLoading, setSubsLoading] = useState(false);

  useEffect(() => {
    setSlot1(String(settings.featuredProductIds?.[0] || ''));
    setSlot2(String(settings.featuredProductIds?.[1] || ''));
    setContent(resolveHomepageContent(settings));
    setSocial(resolveSocialLinks(settings));
    setPolicies(resolvePolicyPages(settings));
  }, [settings]);

  useEffect(() => {
    setBannerSlots(resolveThreeBanners(banners));
  }, [banners]);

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

  const saveFeaturedPair = async () => {
    setSaving(true);
    try {
      const ids = [Number(slot1), Number(slot2)].filter((n) => Number.isFinite(n) && n > 0);
      const uniqueIds = Array.from(new Set(ids)).slice(0, 2);
      await apiFetch(
        '/api/admin/featured-products',
        { method: 'PUT', body: JSON.stringify({ productIds: uniqueIds }) },
        token,
      );
      await onChanged();
      notify('Featured 2 products saved.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save featured products.', true);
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

  const saveSingleBanner = async (idx: number) => {
    const b = bannerSlots[idx];
    if (!b.title.trim()) {
      notify(`Banner ${idx + 1} needs a heading.`, true);
      return;
    }
    setSaving(true);
    try {
      const isFallbackId = b.id >= 9000;
      const payload = {
        title: b.title.trim(),
        subtitle: b.subtitle || '',
        imageUrl: b.imageUrl || '',
        ctaLabel: b.ctaLabel || 'Shop Now',
        ctaLink: b.ctaLink || '#all-products',
        badgeText: b.badgeText || '',
        bgColor: b.bgColor || '#390078',
        isActive: b.isActive !== false,
        sortOrder: idx,
      };
      if (isFallbackId) {
        await apiFetch('/api/admin/banners', { method: 'POST', body: JSON.stringify(payload) }, token);
      } else {
        await apiFetch(`/api/admin/banners/${b.id}`, { method: 'PUT', body: JSON.stringify(payload) }, token);
      }
      await onChanged();
      notify(`Banner ${idx + 1} saved.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save banner.', true);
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
        <h2 className="text-xl font-bold text-slate-900">Homepage Manager</h2>
        <p className="text-sm text-slate-500">
          Control your 2 Featured Products, 3 rotating banners, Why Choose Us, Our Story, Our Journey, social links, policies & newsletter subscribers.
        </p>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'featured' as const, label: 'Featured 2 Products' },
          { id: 'banners' as const, label: '3 Rotating Banners' },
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
                ? 'bg-[#6500C8] text-white shadow-xs'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. EXACTLY 2 FEATURED PRODUCTS */}
      {sectionTab === 'featured' && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Star className="h-4 w-4 text-[#FFC107] fill-current" />
                Homepage Featured Products (Exactly 2 Slots)
              </h3>
              <p className="text-xs text-slate-500">
                Only the 2 selected products appear in the Featured Products box next to Shop by Collection.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSlot1(slot2);
                setSlot2(slot1);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" /> Swap Order
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[
              { label: 'Featured Product 1', val: slot1, set: setSlot1 },
              { label: 'Featured Product 2', val: slot2, set: setSlot2 },
            ].map((slot) => {
              const chosen = activeProducts.find((p) => String(p.id) === slot.val);
              return (
                <div key={slot.label} className="rounded-xl border border-purple-100 bg-purple-50/40 p-4">
                  <label className="block text-xs font-bold text-[#390078]">
                    {slot.label}
                    <select
                      value={slot.val}
                      onChange={(e) => slot.set(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                    >
                      <option value="">— Auto-select fallback —</option>
                      {activeProducts.map((p) => (
                        <option key={p.id} value={String(p.id)}>
                          {p.title} ({formatAED(p.effectivePriceFils)})
                        </option>
                      ))}
                    </select>
                  </label>
                  {chosen && (
                    <div className="mt-3 flex items-center gap-3 rounded-lg bg-white p-2.5 shadow-xs">
                      {chosen.images[0]?.url && (
                        <img
                          src={chosen.images[0].url}
                          alt={chosen.title}
                          className="h-12 w-12 rounded-lg object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-slate-900">{chosen.title}</p>
                        <p className="text-xs font-semibold text-[#6500C8]">{formatAED(chosen.effectivePriceFils)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => slot.set('')}
                        className="text-xs font-semibold text-red-600 hover:underline"
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={saveFeaturedPair}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#6500C8] px-5 text-sm font-bold text-white hover:bg-[#390078] disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Featured 2 Products
          </button>
        </div>
      )}

      {/* 2. EXACTLY 3 HOMEPAGE BANNERS */}
      {sectionTab === 'banners' && (
        <div className="space-y-4">
          {bannerSlots.map((b, idx) => (
            <div key={`banner-slot-${idx}-${b.id}`} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#390078]">Slide Banner {idx + 1} of 3</h3>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={b.isActive !== false}
                    onChange={(e) => {
                      const next = [...bannerSlots];
                      next[idx] = { ...b, isActive: e.target.checked };
                      setBannerSlots(next);
                    }}
                  />
                  Enabled
                </label>
              </div>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-7">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Badge Text
                      <input
                        value={b.badgeText}
                        onChange={(e) => {
                          const next = [...bannerSlots];
                          next[idx] = { ...b, badgeText: e.target.value };
                          setBannerSlots(next);
                        }}
                        className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-700">
                      Heading
                      <input
                        value={b.title}
                        onChange={(e) => {
                          const next = [...bannerSlots];
                          next[idx] = { ...b, title: e.target.value };
                          setBannerSlots(next);
                        }}
                        className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
                      />
                    </label>
                  </div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Description / Subtitle
                    <input
                      value={b.subtitle}
                      onChange={(e) => {
                        const next = [...bannerSlots];
                        next[idx] = { ...b, subtitle: e.target.value };
                        setBannerSlots(next);
                      }}
                      className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
                    />
                  </label>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Button Text
                      <input
                        value={b.ctaLabel}
                        onChange={(e) => {
                          const next = [...bannerSlots];
                          next[idx] = { ...b, ctaLabel: e.target.value };
                          setBannerSlots(next);
                        }}
                        className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-700">
                      Button Link (#all-products, #featured-products, or URL)
                      <input
                        value={b.ctaLink}
                        onChange={(e) => {
                          const next = [...bannerSlots];
                          next[idx] = { ...b, ctaLink: e.target.value };
                          setBannerSlots(next);
                        }}
                        className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
                      />
                    </label>
                  </div>
                </div>
                <div className="space-y-2 lg:col-span-5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Banner Image URL
                    <input
                      value={b.imageUrl}
                      onChange={(e) => {
                        const next = [...bannerSlots];
                        next[idx] = { ...b, imageUrl: e.target.value };
                        setBannerSlots(next);
                      }}
                      placeholder="https://... or drop image below"
                      className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs"
                    />
                  </label>
                  <ImageDropZone
                    compact
                    uploading={uploadingKey === `banner-${idx}`}
                    label="Drop banner image or click to browse"
                    onFiles={(files) =>
                      handleImageUpload(`banner-${idx}`, files, (url) => {
                        const next = [...bannerSlots];
                        next[idx] = { ...b, imageUrl: url };
                        setBannerSlots(next);
                      })
                    }
                  />
                  {b.imageUrl && (
                    <img src={b.imageUrl} alt={b.title} className="h-24 w-full rounded-lg border border-slate-200 object-cover" />
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => saveSingleBanner(idx)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#6500C8] px-4 text-xs font-bold text-white hover:bg-[#390078] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" /> Save Banner {idx + 1}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 3. WHY CHOOSE US, STORY & JOURNEY */}
      {sectionTab === 'content' && (
        <div className="space-y-5">
          {/* Why Choose Us */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-900">Why Choose Us & Comparison Table</h3>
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
                className="inline-flex items-center gap-1 text-xs font-bold text-[#6500C8] hover:underline"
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
                  handleImageUpload('story', files, (url) => setContent({ ...content, storyImageUrl: url }))
                }
              />
              {content.storyImageUrl && (
                <img src={content.storyImageUrl} alt="Story visual" className="h-28 w-44 rounded-lg border border-slate-200 object-cover" />
              )}
            </div>
          </div>

          {/* Our Journey */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-900">Our Journey & Steps</h3>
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
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#6500C8] px-5 text-sm font-bold text-white hover:bg-[#390078] disabled:opacity-50"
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
            <h3 className="text-base font-bold text-slate-900">Facebook Feedback & Social Links</h3>
            <label className="block text-xs font-semibold text-slate-700">
              Facebook Feedback Button URL
              <input
                value={content.facebookUrl}
                onChange={(e) => setContent({ ...content, facebookUrl: e.target.value })}
                placeholder="https://facebook.com/yourpage"
                className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </label>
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
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#6500C8] px-5 text-sm font-bold text-white hover:bg-[#390078] disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Social Links & Policies
          </button>
        </div>
      )}

      {/* 5. NEWSLETTER SUBSCRIBERS */}
      {sectionTab === 'newsletter' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Mail className="h-4 w-4 text-[#6500C8]" />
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
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#6500C8] px-3 text-xs font-bold text-white hover:bg-[#390078] disabled:opacity-45"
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
