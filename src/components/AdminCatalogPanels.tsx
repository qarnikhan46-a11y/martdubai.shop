import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiFetch, buildWhatsAppUrl, uploadImageFile } from '../lib/api';
import { replaceCatalogWithShopifyImport } from '../lib/firebaseStore';
import { getCurrencyByCode, GLOBAL_CURRENCIES } from '../shared/currencies';
import { ImageDropZone } from './ImageDropZone';
import {
  formatAEDFull,
  setActiveCurrency,
  type Banner,
  type BundleOffer,
  type Category,
  type DiscountCode,
  type Product,
  type ProductStatus,
  type StoreSettings,
} from '../shared/types';

/* ============================
   PRODUCTS MANAGER
   ============================ */
export function AdminProductsPanel({
  products,
  categories,
  token,
  onChanged,
  notify,
}: {
  products: Product[];
  categories: Category[];
  token: string;
  onChanged: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [confirmSyncCatalog, setConfirmSyncCatalog] = useState(false);
  const [syncingCatalog, setSyncingCatalog] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');

  const handleSyncCsvCatalog = async () => {
    setSyncingCatalog(true);
    try {
      const res = await replaceCatalogWithShopifyImport();
      setConfirmSyncCatalog(false);
      notify(
        `Catalog replaced: ${res.importedCategories} collections & ${res.importedProducts} products synced (removed ${res.deletedProducts} old products).`,
      );
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to sync CSV catalog', true);
    } finally {
      setSyncingCatalog(false);
    }
  };

  const openNew = () => {
    setImageUrlInput('');
    setEditing({
      id: null,
      title: '',
      sku: '',
      shortDesc: '',
      description: '',
      ingredients: '',
      allergensHas: '',
      allergensMay: '',
      categoryId: categories[0]?.id ?? null,
      regularPriceAed: '50',
      salePriceAed: '',
      stockQty: 50,
      trackInventory: true,
      status: 'active' as ProductStatus,
      isFeatured: true,
      showInHero: false,
      heroSortOrder: 0,
      tagsText: '',
      coat: '',
      stageColor: '#F7F7F5',
      proteinLabel: '',
      seoTitle: '',
      seoDescription: '',
      foilIndex: null,
      images: [] as Array<{ url: string; altText: string; isPrimary: boolean }>,
      variants: [] as Array<{ name: string; sku: string; priceAed: string; stockQty: number; isActive: boolean }>,
      bundles: [
        { label: 'Buy 1', quantity: 1, totalPriceAed: '50', badgeText: '', isPopular: false, isActive: true },
        { label: 'Buy 2', quantity: 2, totalPriceAed: '90', badgeText: 'Save AED 10', isPopular: false, isActive: true },
        { label: 'Buy 3', quantity: 3, totalPriceAed: '135', badgeText: 'MOST POPULAR', isPopular: true, isActive: true },
      ],
    });
  };

  const openEdit = (p: Product) => {
    setEditing({
      id: p.id,
      title: p.title,
      sku: p.sku,
      shortDesc: p.shortDesc,
      description: p.description,
      ingredients: p.ingredients,
      allergensHas: p.allergensHas,
      allergensMay: p.allergensMay,
      categoryId: p.categoryId,
      regularPriceAed: (p.regularPriceFils / 100).toFixed(2).replace(/\.00$/, ''),
      salePriceAed: p.salePriceFils !== null ? (p.salePriceFils / 100).toFixed(2).replace(/\.00$/, '') : '',
      stockQty: p.stockQty,
      trackInventory: p.trackInventory,
      status: p.status,
      isFeatured: p.isFeatured,
      showInHero: Boolean(p.showInHero),
      heroSortOrder: Number(p.heroSortOrder || 0),
      tagsText: p.tags.join(', '),
      coat: p.coat,
      stageColor: p.stageColor || '#f7bdcb',
      proteinLabel: p.proteinLabel,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      foilIndex: p.foilIndex,
      images: p.images.map((im) => ({ url: im.url, altText: im.altText, isPrimary: im.isPrimary })),
      variants: p.variants.map((v) => ({
        id: v.id,
        name: v.name,
        sku: v.sku,
        priceAed: (v.priceFils / 100).toFixed(2).replace(/\.00$/, ''),
        stockQty: v.stockQty,
        isActive: v.isActive,
      })),
      bundles: p.bundles.map((b) => ({
        id: b.id,
        label: b.label,
        quantity: b.quantity,
        totalPriceAed: (b.totalPriceFils / 100).toFixed(2).replace(/\.00$/, ''),
        badgeText: b.badgeText,
        isPopular: b.isPopular,
        isActive: b.isActive,
      })),
    });
  };

  const MAX_PRODUCT_IMAGES = 10;

  const handleUploadImages = async (files: FileList | File[]) => {
    const arr = Array.from(files);
    if (arr.length === 0 || !editing) return;
    const remaining = MAX_PRODUCT_IMAGES - editing.images.length;
    if (remaining <= 0) {
      notify('Maximum 10 images allowed per product. Remove one to upload another.', true);
      return;
    }
    const toUpload = arr.slice(0, remaining);
    if (arr.length > remaining) {
      notify(`Only ${remaining} more image${remaining === 1 ? '' : 's'} allowed (max 10 per product).`);
    }
    setUploading(true);
    try {
      const uploaded: Array<{ url: string; altText: string; isPrimary: boolean }> = [];
      for (const file of toUpload) {
        const url = await uploadImageFile(file, token);
        uploaded.push({ url, altText: editing?.title || file.name, isPrimary: false });
      }
      setEditing((prev: any) => {
        const merged = [...prev.images, ...uploaded].slice(0, MAX_PRODUCT_IMAGES);
        if (!merged.some((im) => im.isPrimary) && merged.length > 0) {
          merged[0] = { ...merged[0], isPrimary: true };
        }
        return { ...prev, images: merged };
      });
      notify(`${uploaded.length} image${uploaded.length > 1 ? 's' : ''} uploaded.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed', true);
    } finally {
      setUploading(false);
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed || !editing) return;
    if (editing.images.length >= MAX_PRODUCT_IMAGES) {
      notify('Maximum 10 images allowed per product.', true);
      return;
    }
    setEditing((prev: any) => ({
      ...prev,
      images: [
        ...prev.images,
        { url: trimmed, altText: prev.title || 'Product image', isPrimary: prev.images.length === 0 },
      ],
    }));
    setImageUrlInput('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const toFils = (v: string) => Math.max(0, Math.round((Number(v) || 0) * 100));
      const payload = {
        title: editing.title.trim(),
        sku: editing.sku.trim(),
        shortDesc: editing.shortDesc.trim(),
        description: editing.description.trim(),
        ingredients: editing.ingredients.trim(),
        allergensHas: editing.allergensHas.trim(),
        allergensMay: editing.allergensMay.trim(),
        categoryId: editing.categoryId ? Number(editing.categoryId) : null,
        regularPriceFils: toFils(editing.regularPriceAed),
        salePriceFils: editing.salePriceAed.trim() !== '' ? toFils(editing.salePriceAed) : null,
        stockQty: Math.max(0, Math.round(Number(editing.stockQty) || 0)),
        trackInventory: Boolean(editing.trackInventory),
        status: editing.status,
        isFeatured: Boolean(editing.isFeatured),
        showInHero: Boolean(editing.showInHero),
        heroSortOrder: Number(editing.heroSortOrder || 0),
        tags: String(editing.tagsText || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        coat: editing.coat.trim(),
        stageColor: editing.stageColor || '#f7bdcb',
        proteinLabel: editing.proteinLabel.trim(),
        seoTitle: editing.seoTitle.trim(),
        seoDescription: editing.seoDescription.trim(),
        foilIndex: editing.foilIndex === '' || editing.foilIndex === null ? null : Number(editing.foilIndex),
        images: editing.images.filter((im: any) => im.url.trim()),
        variants: editing.variants
          .filter((v: any) => v.name.trim())
          .map((v: any) => ({
            name: v.name.trim(),
            sku: v.sku.trim(),
            priceFils: toFils(v.priceAed),
            stockQty: Math.max(0, Math.round(Number(v.stockQty) || 0)),
            isActive: Boolean(v.isActive),
          })),
        bundles: editing.bundles
          .filter((b: any) => b.label.trim())
          .map((b: any) => ({
            label: b.label.trim(),
            quantity: Math.max(1, Math.round(Number(b.quantity) || 1)),
            totalPriceFils: toFils(b.totalPriceAed),
            badgeText: b.badgeText.trim(),
            isPopular: Boolean(b.isPopular),
            isActive: Boolean(b.isActive),
          })),
      };

      if (editing.id) {
        await apiFetch(`/api/admin/products/${editing.id}`, { method: 'PUT', body: JSON.stringify(payload) }, token);
        notify('Product updated.');
      } else {
        await apiFetch('/api/admin/products', { method: 'POST', body: JSON.stringify(payload) }, token);
        notify('Product created.');
      }
      setEditing(null);
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save product', true);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: Product) => {
    try {
      await apiFetch(`/api/admin/products/${p.id}`, { method: 'DELETE' }, token);
      setConfirmDeleteId(null);
      notify(`"${p.title}" deleted.`);
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed', true);
    }
  };

  const handleDuplicate = async (p: Product) => {
    try {
      const payload = {
        title: `${p.title} (Copy)`.slice(0, 180),
        sku: p.sku ? `${p.sku}-COPY`.slice(0, 80) : '',
        shortDesc: p.shortDesc || '',
        description: p.description || '',
        ingredients: p.ingredients || '',
        allergensHas: p.allergensHas || '',
        allergensMay: p.allergensMay || '',
        categoryId: p.categoryId ?? null,
        regularPriceFils: p.regularPriceFils,
        salePriceFils: p.salePriceFils ?? null,
        stockQty: p.stockQty || 0,
        trackInventory: Boolean(p.trackInventory),
        status: 'draft' as ProductStatus,
        isFeatured: false,
        showInHero: false,
        heroSortOrder: 0,
        tags: Array.isArray(p.tags) ? p.tags : [],
        coat: p.coat || '',
        stageColor: p.stageColor || '#f7bdcb',
        proteinLabel: p.proteinLabel || '',
        seoTitle: p.seoTitle || '',
        seoDescription: p.seoDescription || '',
        foilIndex: p.foilIndex ?? null,
        images: (p.images || []).slice(0, 10).map((im, i) => ({
          url: im.url,
          altText: im.altText || p.title,
          isPrimary: i === 0,
        })),
        variants: (p.variants || []).map((v) => ({
          name: v.name,
          sku: v.sku,
          priceFils: v.priceFils,
          stockQty: v.stockQty,
          isActive: v.isActive,
        })),
        bundles: (p.bundles || []).map((b) => ({
          label: b.label,
          quantity: b.quantity,
          totalPriceFils: b.totalPriceFils,
          badgeText: b.badgeText,
          isPopular: b.isPopular,
          isActive: b.isActive,
        })),
      };
      await apiFetch('/api/admin/products', { method: 'POST', body: JSON.stringify(payload) }, token);
      notify(`Duplicated "${p.title}" as Draft.`);
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Duplicate failed', true);
    }
  };

  const filtered = products.filter(
    (p) =>
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Products</h2>
          <p className="text-sm text-slate-500">Manage inventory, AED pricing, images, variants, SEO, and quantity bundles.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {confirmSyncCatalog ? (
            <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border-2 border-[#FFC107] bg-[#0A0A0A] px-3 py-2 text-white shadow-md">
              <span className="text-xs font-semibold text-zinc-100">
                Delete ALL old products/collections &amp; load 8 collections + 39 CSV products?
              </span>
              <button
                type="button"
                disabled={syncingCatalog}
                onClick={handleSyncCsvCatalog}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#FFC107] px-3 text-xs font-black text-[#0A0A0A] hover:bg-[#ffca28] disabled:opacity-60"
              >
                {syncingCatalog ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                {syncingCatalog ? 'Replacing...' : 'Yes, Replace Now'}
              </button>
              <button
                type="button"
                disabled={syncingCatalog}
                onClick={() => setConfirmSyncCatalog(false)}
                className="h-8 rounded-lg border border-white/25 bg-white/10 px-2.5 text-xs font-semibold text-white hover:bg-white/20"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmSyncCatalog(true)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#FFC107] px-4 text-sm font-black text-[#0A0A0A] shadow-sm transition hover:bg-[#ffca28]"
            >
              <RefreshCw className="h-4 w-4" />
              Sync CSV Catalog (8 Collections · 39 Products)
            </button>
          )}
          <button
            type="button"
            onClick={openNew}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#008060] px-4 text-sm font-semibold text-white transition hover:bg-[#006e52]"
          >
            <Plus className="h-4 w-4" />
            Add product
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products by title or SKU..."
            className="h-9 w-full max-w-sm rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-[#008060]"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Inventory</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Bundles</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-1 sm:h-20 sm:w-20">
                        {p.images[0]?.url ? (
                          <img src={p.images[0].url} alt={p.title} className="h-full w-full object-contain" referrerPolicy="no-referrer" />
                        ) : (
                          <span className="text-[10px] font-bold text-slate-400">NO IMG</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate font-semibold text-slate-900">{p.title}</span>
                          {p.showInHero && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                              HERO BANNER
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">
                          {p.categoryName || 'Uncategorised'} {p.sku ? `· ${p.sku}` : ''} {p.isFeatured ? '· Featured' : ''}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold capitalize ${
                        p.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700'
                          : p.status === 'draft'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {p.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-slate-700">
                    {p.trackInventory ? `${p.stockQty} in stock` : 'Untracked'}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    <div className="font-semibold text-slate-900">{formatAEDFull(p.effectivePriceFils)}</div>
                    {p.salePriceFils !== null && p.salePriceFils < p.regularPriceFils && (
                      <div className="text-xs text-slate-400 line-through">{formatAEDFull(p.regularPriceFils)}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{p.bundles.length} offers</td>
                  <td className="px-4 py-3 text-right">
                    {confirmDeleteId === p.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            handleDuplicate(p);
                          }}
                          title="Duplicate product as Draft"
                          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Copy
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            setImageUrlInput('');
                            openEdit(p);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(p.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                    No products found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Editor Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="flex max-h-[92svh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-lg font-bold text-slate-900">{editing.id ? 'Edit product' : 'Add product'}</h3>
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg p-1.5 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto p-5 text-sm">
              {/* Prominent Product Images Drag & Drop Upload Section (Top of modal!) */}
              <ImageDropZone
                multiple
                uploading={uploading}
                disabled={editing.images.length >= MAX_PRODUCT_IMAGES}
                onFiles={(files) => handleUploadImages(files)}
                className="p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">Product Images</h4>
                      <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${editing.images.length >= MAX_PRODUCT_IMAGES ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-700'}`}>
                        {editing.images.length} / {MAX_PRODUCT_IMAGES} Images
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">Drag &amp; drop or upload up to 10 clear product photos (PNG, JPG, WebP — max 5 MB each).</p>
                  </div>
                  <label className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold text-white shadow-sm transition ${editing.images.length >= MAX_PRODUCT_IMAGES || uploading ? 'cursor-not-allowed bg-slate-400' : 'cursor-pointer bg-[#008060] hover:bg-[#006e52]'}`}>
                    {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    {uploading ? 'Uploading...' : editing.images.length >= MAX_PRODUCT_IMAGES ? 'Max 10 Reached' : 'Upload Images'}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploading || editing.images.length >= MAX_PRODUCT_IMAGES}
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          handleUploadImages(e.target.files);
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                {editing.images.length > 0 ? (
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {editing.images.map((im: any, idx: number) => (
                      <div key={idx} className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5">
                        <div className="relative aspect-square overflow-hidden rounded-lg bg-slate-50">
                          <img src={im.url} alt="" className="h-full w-full object-contain" referrerPolicy="no-referrer" />
                          {im.isPrimary && (
                            <span className="absolute left-1.5 top-1.5 rounded bg-[#FFC107] px-1.5 py-0.5 text-[9px] font-black uppercase text-black">
                              Main
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setEditing({
                                ...editing,
                                images: editing.images.map((x: any, i: number) => ({ ...x, isPrimary: i === idx })),
                              })
                            }
                            className={`text-[10px] font-bold ${im.isPrimary ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-900'}`}
                          >
                            {im.isPrimary ? 'Primary' : 'Set Main'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const filtered = editing.images.filter((_: any, i: number) => i !== idx);
                              if (filtered.length > 0 && !filtered.some((x: any) => x.isPrimary)) {
                                filtered[0] = { ...filtered[0], isPrimary: true };
                              }
                              setEditing({ ...editing, images: filtered });
                            }}
                            className="inline-flex items-center gap-0.5 text-[10px] font-bold text-red-600 hover:underline"
                          >
                            <Trash2 className="h-3 w-3" /> Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <label className="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white py-6 text-center transition hover:border-[#008060]">
                    <Upload className="h-6 w-6 text-slate-400" />
                    <span className="mt-1.5 text-xs font-bold text-slate-700">Drag &amp; drop photos here, or click to browse</span>
                    <span className="mt-0.5 text-[11px] text-slate-400">Stored permanently in your store database</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          handleUploadImages(e.target.files);
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                )}

                <div className="mt-3 flex gap-2">
                  <input
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="Or paste image URL (https://...)"
                    className="h-9 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs"
                  />
                  <button
                    type="button"
                    disabled={editing.images.length >= MAX_PRODUCT_IMAGES || !imageUrlInput.trim()}
                    onClick={handleAddImageUrl}
                    className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-45"
                  >
                    + Add URL
                  </button>
                </div>
              </ImageDropZone>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Title *</label>
                  <input
                    required
                    value={editing.title}
                    onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-[#008060]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Category</label>
                  <select
                    value={editing.categoryId ?? ''}
                    onChange={(e) => setEditing({ ...editing, categoryId: e.target.value ? Number(e.target.value) : null })}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-[#008060]"
                  >
                    <option value="">Uncategorised</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
                  <select
                    value={editing.status}
                    onChange={(e) => setEditing({ ...editing, status: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-[#008060]"
                  >
                    <option value="active">Active</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Original / Regular Price *</label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="e.g. 80"
                    value={editing.regularPriceAed}
                    onChange={(e) => setEditing({ ...editing, regularPriceAed: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-[#008060]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Sale / Discount Price (optional)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="e.g. 50"
                    value={editing.salePriceAed}
                    onChange={(e) => setEditing({ ...editing, salePriceAed: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-[#008060]"
                  />
                  {(() => {
                    const reg = Number(editing.regularPriceAed);
                    const sale = Number(editing.salePriceAed);
                    if (editing.salePriceAed.trim() !== '' && Number.isFinite(reg) && Number.isFinite(sale) && reg > 0 && sale >= 0 && sale < reg) {
                      const diffFils = Math.round((reg - sale) * 100);
                      const pct = Math.round(((reg - sale) / reg) * 100);
                      return (
                        <p className="mt-1 text-[11px] font-bold text-emerald-700">
                          Customer sees: <span className="line-through text-slate-400">{formatAEDFull(Math.round(reg * 100))}</span>{' '}
                          <span className="text-rose-600">{formatAEDFull(Math.round(sale * 100))}</span>{' '}
                          · Save {formatAEDFull(diffFils)} (-{pct}%)
                        </p>
                      );
                    }
                    return null;
                  })()}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">SKU</label>
                  <input
                    value={editing.sku}
                    onChange={(e) => setEditing({ ...editing, sku: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-[#008060]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Stock Quantity</label>
                  <input
                    type="number"
                    min="0"
                    value={editing.stockQty}
                    onChange={(e) => setEditing({ ...editing, stockQty: Number(e.target.value) })}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-[#008060]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Card Backdrop Color</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={editing.stageColor}
                      onChange={(e) => setEditing({ ...editing, stageColor: e.target.value })}
                      className="h-10 w-12 rounded-lg border border-slate-300 p-0.5"
                    />
                    <input
                      value={editing.stageColor}
                      onChange={(e) => setEditing({ ...editing, stageColor: e.target.value })}
                      className="h-10 flex-1 rounded-lg border border-slate-300 px-3 font-mono text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Tags (comma separated)</label>
                  <input
                    value={editing.tagsText}
                    onChange={(e) => setEditing({ ...editing, tagsText: e.target.value })}
                    placeholder="Best Seller, Trending, Gift"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-[#008060]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-5 sm:col-span-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={editing.isFeatured}
                      onChange={(e) => setEditing({ ...editing, isFeatured: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-[#008060]"
                    />
                    Feature on homepage
                  </label>
                  <label className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-900">
                    <input
                      type="checkbox"
                      checked={Boolean(editing.showInHero)}
                      onChange={(e) => setEditing({ ...editing, showInHero: e.target.checked })}
                      className="h-4 w-4 rounded border-amber-400 text-amber-600"
                    />
                    Show in Top Hero Banner
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={editing.trackInventory}
                      onChange={(e) => setEditing({ ...editing, trackInventory: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-[#008060]"
                    />
                    Track inventory
                  </label>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Short Summary</label>
                  <input
                    value={editing.shortDesc}
                    onChange={(e) => setEditing({ ...editing, shortDesc: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-[#008060]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Full Description</label>
                  <textarea
                    rows={3}
                    value={editing.description}
                    onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 p-3 outline-none focus:border-[#008060]"
                  />
                </div>
              </div>

              {/* Product Variants */}
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">Product Variants (optional)</h4>
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        variants: [
                          ...editing.variants,
                          {
                            name: '',
                            sku: '',
                            priceAed: editing.salePriceAed || editing.regularPriceAed || '50',
                            stockQty: Number(editing.stockQty) || 0,
                            isActive: true,
                          },
                        ],
                      })
                    }
                    className="text-xs font-semibold text-[#008060] hover:underline"
                  >
                    + Add variant
                  </button>
                </div>
                {editing.variants.length > 0 ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-12 gap-2 px-2.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      <span className="col-span-4">Variant name</span>
                      <span className="col-span-3">SKU</span>
                      <span className="col-span-2">Price (AED)</span>
                      <span className="col-span-2">Stock</span>
                      <span className="col-span-1 text-center">Del</span>
                    </div>
                    {editing.variants.map((v: any, idx: number) => (
                      <div key={idx} className="grid grid-cols-12 items-center gap-2 rounded-lg bg-slate-50 p-2.5">
                        <input
                          value={v.name}
                          onChange={(e) => {
                            const next = [...editing.variants];
                            next[idx] = { ...next[idx], name: e.target.value };
                            setEditing({ ...editing, variants: next });
                          }}
                          placeholder="e.g. Box of 12"
                          className="col-span-4 h-8 rounded border border-slate-300 bg-white px-2 text-xs"
                        />
                        <input
                          value={v.sku}
                          onChange={(e) => {
                            const next = [...editing.variants];
                            next[idx] = { ...next[idx], sku: e.target.value };
                            setEditing({ ...editing, variants: next });
                          }}
                          placeholder="SKU"
                          className="col-span-3 h-8 rounded border border-slate-300 bg-white px-2 text-xs"
                        />
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={v.priceAed}
                          onChange={(e) => {
                            const next = [...editing.variants];
                            next[idx] = { ...next[idx], priceAed: e.target.value };
                            setEditing({ ...editing, variants: next });
                          }}
                          className="col-span-2 h-8 rounded border border-slate-300 bg-white px-2 text-xs"
                        />
                        <input
                          type="number"
                          min="0"
                          value={v.stockQty}
                          onChange={(e) => {
                            const next = [...editing.variants];
                            next[idx] = { ...next[idx], stockQty: Number(e.target.value) };
                            setEditing({ ...editing, variants: next });
                          }}
                          className="col-span-2 h-8 rounded border border-slate-300 bg-white px-2 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({ ...editing, variants: editing.variants.filter((_: any, i: number) => i !== idx) })
                          }
                          className="col-span-1 flex justify-center text-red-600"
                          title="Remove variant"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">No variants added. Base product price and stock apply.</p>
                )}
              </div>

              {/* Quantity Bundle Offers */}
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">Quantity Bundle Offers (AED)</h4>
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        bundles: [
                          ...editing.bundles,
                          {
                            label: `Buy ${editing.bundles.length + 1}`,
                            quantity: editing.bundles.length + 1,
                            totalPriceAed: String((Number(editing.regularPriceAed) || 50) * (editing.bundles.length + 1)),
                            badgeText: '',
                            isPopular: false,
                            isActive: true,
                          },
                        ],
                      })
                    }
                    className="text-xs font-semibold text-[#008060] hover:underline"
                  >
                    + Add bundle tier
                  </button>
                </div>
                <div className="space-y-2.5">
                  {editing.bundles.length > 0 && (
                    <div className="grid grid-cols-12 gap-2 px-2.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      <span className="col-span-4">Label</span>
                      <span className="col-span-2">Qty</span>
                      <span className="col-span-2">Total AED</span>
                      <span className="col-span-2">Badge</span>
                      <span className="col-span-1 text-center">Pop.</span>
                      <span className="col-span-1 text-center">Del</span>
                    </div>
                  )}
                  {editing.bundles.map((b: any, idx: number) => (
                    <div key={idx} className="grid grid-cols-12 items-center gap-2 rounded-lg bg-slate-50 p-2.5">
                      <input
                        value={b.label}
                        onChange={(e) => {
                          const next = [...editing.bundles];
                          next[idx] = { ...next[idx], label: e.target.value };
                          setEditing({ ...editing, bundles: next });
                        }}
                        placeholder="Label (e.g. Buy 3)"
                        className="col-span-4 h-8 rounded border border-slate-300 bg-white px-2 text-xs"
                      />
                      <input
                        type="number"
                        min="1"
                        value={b.quantity}
                        onChange={(e) => {
                          const next = [...editing.bundles];
                          next[idx] = { ...next[idx], quantity: Number(e.target.value) };
                          setEditing({ ...editing, bundles: next });
                        }}
                        title="Quantity"
                        className="col-span-2 h-8 rounded border border-slate-300 bg-white px-2 text-xs"
                      />
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={b.totalPriceAed}
                        onChange={(e) => {
                          const next = [...editing.bundles];
                          next[idx] = { ...next[idx], totalPriceAed: e.target.value };
                          setEditing({ ...editing, bundles: next });
                        }}
                        title="Total AED"
                        className="col-span-2 h-8 rounded border border-slate-300 bg-white px-2 text-xs"
                      />
                      <input
                        value={b.badgeText}
                        onChange={(e) => {
                          const next = [...editing.bundles];
                          next[idx] = { ...next[idx], badgeText: e.target.value };
                          setEditing({ ...editing, bundles: next });
                        }}
                        placeholder="Badge"
                        className="col-span-2 h-8 rounded border border-slate-300 bg-white px-2 text-xs"
                      />
                      <label className="col-span-1 flex items-center justify-center" title="Most Popular (Red Badge)">
                        <input
                          type="checkbox"
                          checked={b.isPopular}
                          onChange={(e) => {
                            const next = editing.bundles.map((item: any, i: number) => ({
                              ...item,
                              isPopular: i === idx ? e.target.checked : item.isPopular,
                            }));
                            setEditing({ ...editing, bundles: next });
                          }}
                          className="h-4 w-4 accent-red-600"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({ ...editing, bundles: editing.bundles.filter((_: any, i: number) => i !== idx) })
                        }
                        className="col-span-1 flex justify-center text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* SEO */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">SEO Title</label>
                  <input
                    value={editing.seoTitle}
                    onChange={(e) => setEditing({ ...editing, seoTitle: e.target.value })}
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">SEO Meta Description</label>
                  <input
                    value={editing.seoDescription}
                    onChange={(e) => setEditing({ ...editing, seoDescription: e.target.value })}
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3.5">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#008060] px-5 text-sm font-semibold text-white hover:bg-[#006e52] disabled:opacity-50"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save product
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================
   COLLECTIONS MANAGER
   ============================ */
export function AdminCollectionsPanel({
  categories,
  token,
  onChanged,
  notify,
}: {
  categories: Category[];
  token: string;
  onChanged: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [form, setForm] = useState<any>({ id: null, name: '', description: '', imageUrl: '', sortOrder: 0, isActive: true });
  const [saving, setSaving] = useState(false);
  const [uploadingCatImg, setUploadingCatImg] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [confirmSyncCollections, setConfirmSyncCollections] = useState(false);
  const [syncingCollections, setSyncingCollections] = useState(false);

  const handleSyncCatalog = async () => {
    setSyncingCollections(true);
    try {
      const res = await replaceCatalogWithShopifyImport();
      setConfirmSyncCollections(false);
      notify(
        `Replaced catalog: ${res.importedCategories} collections & ${res.importedProducts} products synced (deleted ${res.deletedProducts} old products & ${res.deletedCategories} old collections).`,
      );
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sync failed', true);
    } finally {
      setSyncingCollections(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        imageUrl: form.imageUrl.trim(),
        sortOrder: Number(form.sortOrder) || 0,
        isActive: Boolean(form.isActive),
      };
      if (form.id) {
        await apiFetch(`/api/admin/categories/${form.id}`, { method: 'PUT', body: JSON.stringify(payload) }, token);
        notify('Category updated.');
      } else {
        await apiFetch('/api/admin/categories', { method: 'POST', body: JSON.stringify(payload) }, token);
        notify('Category created.');
      }
      setForm({ id: null, name: '', description: '', imageUrl: '', sortOrder: 0, isActive: true });
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed', true);
    } finally {
      setSaving(false);
    }
  };

  const handleUploadCategoryImage = async (file: File) => {
    setUploadingCatImg(true);
    try {
      const url = await uploadImageFile(file, token);
      setForm((prev: any) => ({ ...prev, imageUrl: url }));
      notify('Category image uploaded.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed', true);
    } finally {
      setUploadingCatImg(false);
    }
  };

  const handleDelete = async (c: Category) => {
    try {
      await apiFetch(`/api/admin/categories/${c.id}`, { method: 'DELETE' }, token);
      setConfirmDeleteId(null);
      if (form.id === c.id) {
        setForm({ id: null, name: '', description: '', imageUrl: '', sortOrder: 0, isActive: true });
      }
      notify(`Category "${c.name}" deleted.`);
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed', true);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Categories / Collections</h2>
          <p className="text-sm text-slate-500">Add, edit, upload images for, or sync all 8 collections &amp; 39 CSV products in one click.</p>
        </div>
        {confirmSyncCollections ? (
          <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border-2 border-[#FFC107] bg-[#0A0A0A] px-3 py-2 text-white shadow-md">
            <span className="text-xs font-semibold text-zinc-100">
              Delete ALL old items &amp; load 8 collections + 39 CSV products?
            </span>
            <button
              type="button"
              disabled={syncingCollections}
              onClick={handleSyncCatalog}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#FFC107] px-3 text-xs font-black text-[#0A0A0A] hover:bg-[#ffca28] disabled:opacity-60"
            >
              {syncingCollections ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              {syncingCollections ? 'Replacing...' : 'Yes, Replace Now'}
            </button>
            <button
              type="button"
              disabled={syncingCollections}
              onClick={() => setConfirmSyncCollections(false)}
              className="h-8 rounded-lg border border-white/25 bg-white/10 px-2.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmSyncCollections(true)}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#FFC107] px-4 text-sm font-black text-[#0A0A0A] shadow-sm transition hover:bg-[#ffca28]"
          >
            <RefreshCw className="h-4 w-4" />
            Load 8 Collections &amp; 39 CSV Products
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form onSubmit={handleSave} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <h3 className="text-sm font-bold text-slate-900">{form.id ? 'Edit category' : 'Add new category'}</h3>
          <input
            required
            placeholder="Category name (e.g. Electronics, Home & Kitchen)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Short description (optional)"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full rounded-lg border border-slate-300 p-3 text-sm"
          />
          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <span className="block text-xs font-semibold text-slate-700">Category Image</span>
            <ImageDropZone
              compact
              uploading={uploadingCatImg}
              onFiles={(files) => {
                const f = Array.from(files)[0];
                if (f) handleUploadCategoryImage(f);
              }}
              label="Drag & drop category image, or click to upload"
            />
            {form.imageUrl && (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-2">
                <img src={form.imageUrl} alt="Category preview" className="h-14 w-14 rounded-lg bg-slate-50 object-contain" referrerPolicy="no-referrer" />
                <button
                  type="button"
                  onClick={() => setForm({ ...form, imageUrl: '' })}
                  className="text-xs font-semibold text-red-600 hover:underline"
                >
                  Remove image
                </button>
              </div>
            )}
            <input
              placeholder="Or paste image URL (optional)"
              value={form.imageUrl}
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs"
            />
          </div>
          <div className="flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              />
              Visible on homepage
            </label>
            <input
              type="number"
              min="0"
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
              className="h-9 w-20 rounded-lg border border-slate-300 px-2 text-xs"
              title="Sort order"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="h-10 flex-1 rounded-lg bg-[#008060] text-sm font-semibold text-white hover:bg-[#006e52]"
            >
              {form.id ? 'Update category' : 'Create category'}
            </button>
            {form.id && (
              <button
                type="button"
                onClick={() => setForm({ id: null, name: '', description: '', imageUrl: '', sortOrder: 0, isActive: true })}
                className="h-10 rounded-lg border border-slate-300 px-3 text-sm font-semibold"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white lg:col-span-7">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Products</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categories.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-1">
                        {c.imageUrl ? (
                          <img src={c.imageUrl} alt={c.name} className="h-full w-full object-contain" referrerPolicy="no-referrer" />
                        ) : (
                          <span className="text-[9px] font-bold text-slate-400">CAT</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900">{c.name}</div>
                        {c.description && <div className="truncate max-w-[180px] text-xs text-slate-500">{c.description}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-slate-600">{c.productCount || 0}</td>
                  <td className="px-4 py-3 text-xs font-semibold">{c.isActive ? 'Active' : 'Hidden'}</td>
                  <td className="px-4 py-3 text-right">
                    {confirmDeleteId === c.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDelete(c)}
                          className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            setForm({ id: c.id, name: c.name, description: c.description, imageUrl: c.imageUrl, sortOrder: c.sortOrder, isActive: c.isActive });
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(c.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {categories.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-sm text-slate-400">
                    No categories yet. Add your first category on the left.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================
   DISCOUNTS / COUPONS
   ============================ */
export function AdminDiscountsPanel({
  discounts,
  products,
  categories,
  token,
  onChanged,
  notify,
}: {
  discounts: DiscountCode[];
  products: Product[];
  categories: Category[];
  token: string;
  onChanged: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const empty = {
    id: null,
    code: '',
    type: 'percent' as 'percent' | 'fixed',
    value: '10',
    minOrderAed: '0',
    maxDiscountAed: '',
    expiresAt: '',
    usageLimit: '',
    scope: 'all' as 'all' | 'products' | 'categories',
    scopeIds: [] as number[],
    isActive: true,
  };
  const [form, setForm] = useState<any>(empty);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        type: form.type,
        value: form.type === 'percent' ? Math.round(Number(form.value) || 0) : Math.round((Number(form.value) || 0) * 100),
        minOrderFils: Math.round((Number(form.minOrderAed) || 0) * 100),
        maxDiscountFils: form.maxDiscountAed ? Math.round(Number(form.maxDiscountAed) * 100) : null,
        expiresAt: form.expiresAt || null,
        usageLimit: form.usageLimit ? Math.round(Number(form.usageLimit)) : null,
        scope: form.scope,
        scopeIds: form.scope === 'all' ? [] : form.scopeIds,
        isActive: Boolean(form.isActive),
      };
      if (form.id) {
        await apiFetch(`/api/admin/discounts/${form.id}`, { method: 'PUT', body: JSON.stringify(payload) }, token);
        notify('Discount updated.');
      } else {
        await apiFetch('/api/admin/discounts', { method: 'POST', body: JSON.stringify(payload) }, token);
        notify('Discount code created.');
      }
      setForm(empty);
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed', true);
    }
  };

  const handleDelete = async (d: DiscountCode) => {
    try {
      await apiFetch(`/api/admin/discounts/${d.id}`, { method: 'DELETE' }, token);
      setConfirmDeleteId(null);
      notify(`Coupon "${d.code}" deleted.`);
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed', true);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Discounts &amp; Coupons</h2>
        <p className="text-sm text-slate-500">All coupon rules are strictly validated on the server before applying at checkout.</p>
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form onSubmit={handleSave} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-sm lg:col-span-5">
          <h3 className="font-bold text-slate-900">{form.id ? 'Edit coupon' : 'Create coupon'}</h3>
          <input
            required
            placeholder="Code (e.g. UAE15)"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono font-bold uppercase"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              className="h-10 rounded-lg border border-slate-300 px-2"
            >
              <option value="percent">Percentage (%)</option>
              <option value="fixed">Fixed AED</option>
            </select>
            <input
              required
              type="number"
              min="1"
              step={form.type === 'percent' ? '1' : '0.01'}
              value={form.value}
              onChange={(e) => setForm({ ...form, value: e.target.value })}
              placeholder={form.type === 'percent' ? '10%' : 'AED 15'}
              className="h-10 rounded-lg border border-slate-300 px-3"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.minOrderAed}
              onChange={(e) => setForm({ ...form, minOrderAed: e.target.value })}
              placeholder="Min order (AED)"
              className="h-10 rounded-lg border border-slate-300 px-3"
            />
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.maxDiscountAed}
              onChange={(e) => setForm({ ...form, maxDiscountAed: e.target.value })}
              placeholder="Max disc (AED)"
              className="h-10 rounded-lg border border-slate-300 px-3"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={form.expiresAt}
              onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
              className="h-10 rounded-lg border border-slate-300 px-2 text-xs"
            />
            <input
              type="number"
              min="1"
              value={form.usageLimit}
              onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
              placeholder="Usage limit"
              className="h-10 rounded-lg border border-slate-300 px-3"
            />
          </div>
          <select
            value={form.scope}
            onChange={(e) => setForm({ ...form, scope: e.target.value, scopeIds: [] })}
            className="h-10 w-full rounded-lg border border-slate-300 px-3"
          >
            <option value="all">Storewide (All products)</option>
            <option value="products">Selected products</option>
            <option value="categories">Selected collections</option>
          </select>
          {form.scope !== 'all' && (
            <div className="max-h-32 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2 text-xs">
              {(form.scope === 'products' ? products : categories).map((item: any) => {
                const checked = form.scopeIds.includes(item.id);
                return (
                  <label key={item.id} className="flex items-center gap-2 py-0.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setForm({
                          ...form,
                          scopeIds: checked
                            ? form.scopeIds.filter((id: number) => id !== item.id)
                            : [...form.scopeIds, item.id],
                        })
                      }
                    />
                    <span>{item.title || item.name}</span>
                  </label>
                );
              })}
            </div>
          )}
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            Coupon enabled
          </label>
          <div className="flex gap-2">
            <button type="submit" className="h-10 flex-1 rounded-lg bg-[#008060] font-semibold text-white hover:bg-[#006e52]">
              {form.id ? 'Update coupon' : 'Create coupon'}
            </button>
            {form.id && (
              <button type="button" onClick={() => setForm(empty)} className="h-10 rounded-lg border border-slate-300 px-3 font-semibold">
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white lg:col-span-7">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Discount</th>
                <th className="px-4 py-3">Uses</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {discounts.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-3 font-mono font-bold text-slate-900">{d.code}</td>
                  <td className="px-4 py-3">
                    {d.type === 'percent' ? `${d.value}%` : formatAEDFull(d.value)}
                    <div className="text-xs text-slate-500 capitalize">Scope: {d.scope}</div>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-slate-600">
                    {d.usedCount}{d.usageLimit ? ` / ${d.usageLimit}` : ''}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded px-2 py-0.5 text-xs font-semibold ${d.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                      {d.isActive ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {confirmDeleteId === d.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => handleDelete(d)} className="rounded bg-red-600 px-2 py-1 text-[11px] font-bold text-white">Confirm</button>
                        <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded border px-2 py-1 text-[11px] font-semibold">Cancel</button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              id: d.id,
                              code: d.code,
                              type: d.type,
                              value: d.type === 'percent' ? String(d.value) : (d.value / 100).toFixed(2),
                              minOrderAed: (d.minOrderFils / 100).toFixed(2),
                              maxDiscountAed: d.maxDiscountFils ? (d.maxDiscountFils / 100).toFixed(2) : '',
                              expiresAt: d.expiresAt ? d.expiresAt.slice(0, 10) : '',
                              usageLimit: d.usageLimit ? String(d.usageLimit) : '',
                              scope: d.scope,
                              scopeIds: d.scopeIds,
                              isActive: d.isActive,
                            })
                          }
                          className="rounded p-1.5 hover:bg-slate-100"
                        >
                          <Edit3 className="h-4 w-4 text-slate-600" />
                        </button>
                        <button type="button" onClick={() => setConfirmDeleteId(d.id)} className="rounded p-1.5 hover:bg-red-50">
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================
   BUNDLES MANAGER
   ============================ */
export function AdminBundlesPanel({
  products,
  bundles,
  token,
  onChanged,
  notify,
}: {
  products: Product[];
  bundles: BundleOffer[];
  token: string;
  onChanged: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [form, setForm] = useState<any>({
    id: null,
    productId: products[0]?.id || '',
    label: 'Buy 3',
    quantity: 3,
    totalPriceAed: '135',
    badgeText: 'MOST POPULAR',
    isPopular: true,
    isActive: true,
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        productId: Number(form.productId),
        label: form.label.trim(),
        quantity: Math.max(1, Number(form.quantity) || 1),
        totalPriceFils: Math.max(0, Math.round((Number(form.totalPriceAed) || 0) * 100)),
        badgeText: form.badgeText.trim(),
        isPopular: Boolean(form.isPopular),
        isActive: Boolean(form.isActive),
        sortOrder: 0,
      };
      if (form.id) {
        await apiFetch(`/api/admin/bundles/${form.id}`, { method: 'PUT', body: JSON.stringify(payload) }, token);
        notify('Bundle updated.');
      } else {
        await apiFetch('/api/admin/bundles', { method: 'POST', body: JSON.stringify(payload) }, token);
        notify('Bundle added.');
      }
      setForm({ ...form, id: null });
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed', true);
    }
  };

  const handleDelete = async (b: BundleOffer) => {
    try {
      await apiFetch(`/api/admin/bundles/${b.id}`, { method: 'DELETE' }, token);
      setConfirmDeleteId(null);
      notify('Bundle deleted.');
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed', true);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Quantity Bundles</h2>
        <p className="text-sm text-slate-500">Configure independent multi-pack offers per product. Bundle totals are validated on the server.</p>
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form onSubmit={handleSave} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-sm lg:col-span-4">
          <h3 className="font-bold text-slate-900">{form.id ? 'Edit bundle' : 'Add bundle offer'}</h3>
          <select
            required
            value={form.productId}
            onChange={(e) => setForm({ ...form, productId: Number(e.target.value) })}
            className="h-10 w-full rounded-lg border border-slate-300 px-2"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.title}</option>
            ))}
          </select>
          <input
            required
            value={form.label}
            onChange={(e) => setForm({ ...form, label: e.target.value })}
            placeholder="Label (e.g. Buy 3 Packs)"
            className="h-10 w-full rounded-lg border border-slate-300 px-3"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              type="number"
              min="1"
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
              placeholder="Quantity"
              className="h-10 rounded-lg border border-slate-300 px-3"
            />
            <input
              required
              type="number"
              min="0"
              step="0.01"
              value={form.totalPriceAed}
              onChange={(e) => setForm({ ...form, totalPriceAed: e.target.value })}
              placeholder="Total AED"
              className="h-10 rounded-lg border border-slate-300 px-3"
            />
          </div>
          <input
            value={form.badgeText}
            onChange={(e) => setForm({ ...form, badgeText: e.target.value })}
            placeholder="Badge text (e.g. MOST POPULAR)"
            className="h-10 w-full rounded-lg border border-slate-300 px-3"
          />
          <label className="flex items-center gap-2 text-xs font-semibold text-red-700">
            <input type="checkbox" checked={form.isPopular} onChange={(e) => setForm({ ...form, isPopular: e.target.checked })} className="accent-red-600" />
            Highlight with RED Most Popular badge
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            Active on product page
          </label>
          <button type="submit" className="h-10 w-full rounded-lg bg-[#008060] font-semibold text-white hover:bg-[#006e52]">
            {form.id ? 'Update bundle' : 'Create bundle'}
          </button>
        </form>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white lg:col-span-8">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Offer</th>
                <th className="px-4 py-3">Total / Unit</th>
                <th className="px-4 py-3">Savings</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bundles.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">{b.productTitle}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 font-semibold">
                      {b.label}
                      {b.isPopular && (
                        <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                          {b.badgeText || 'MOST POPULAR'}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    <div className="font-semibold">{formatAEDFull(b.totalPriceFils)}</div>
                    <div className="text-xs text-slate-500">{formatAEDFull(b.unitPriceFils)}/unit</div>
                  </td>
                  <td className="px-4 py-3 tabular-nums font-semibold text-emerald-700">
                    {b.savingsFils > 0 ? `Save ${formatAEDFull(b.savingsFils)}` : '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {confirmDeleteId === b.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => handleDelete(b)} className="rounded bg-red-600 px-2 py-1 text-[11px] font-bold text-white">Confirm</button>
                        <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded border px-2 py-1 text-[11px] font-semibold">Cancel</button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              id: b.id,
                              productId: b.productId,
                              label: b.label,
                              quantity: b.quantity,
                              totalPriceAed: (b.totalPriceFils / 100).toFixed(2),
                              badgeText: b.badgeText,
                              isPopular: b.isPopular,
                              isActive: b.isActive,
                            })
                          }
                          className="rounded p-1.5 hover:bg-slate-100"
                        >
                          <Edit3 className="h-4 w-4 text-slate-600" />
                        </button>
                        <button type="button" onClick={() => setConfirmDeleteId(b.id)} className="rounded p-1.5 hover:bg-red-50">
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================
   STORE CUSTOMIZATION
   ============================ */
export function AdminCustomizationPanel({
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
  const [form, setForm] = useState<StoreSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [heroIds, setHeroIds] = useState<number[]>(() =>
    [...products]
      .filter((p) => p.showInHero)
      .sort((a, b) => (a.heroSortOrder ?? 0) - (b.heroSortOrder ?? 0) || a.id - b.id)
      .map((p) => p.id),
  );
  useEffect(() => {
    setHeroIds(
      [...products]
        .filter((p) => p.showInHero)
        .sort((a, b) => (a.heroSortOrder ?? 0) - (b.heroSortOrder ?? 0) || a.id - b.id)
        .map((p) => p.id),
    );
  }, [products]);
  const [heroPickId, setHeroPickId] = useState<string>('');
  const [savingHero, setSavingHero] = useState(false);
  const [banForm, setBanForm] = useState<any>({
    id: null,
    title: '',
    subtitle: '',
    imageUrl: '',
    ctaLabel: 'Shop Now',
    ctaLink: '#featured',
    badgeText: 'FREE COD',
    bgColor: '#f4b6c2',
    isActive: true,
    sortOrder: 0,
  });

  const saveSettings = async () => {
    setSaving(true);
    try {
      await apiFetch('/api/admin/settings', { method: 'PUT', body: JSON.stringify(form) }, token);
      notify('Store customization saved.');
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed', true);
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (file: File) => {
    setUploadingLogo(true);
    try {
      const url = await uploadImageFile(file, token);
      setForm((prev) => ({ ...prev, logoUrl: url }));
      notify('Logo uploaded. Click Save Changes to publish.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed', true);
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleBannerUpload = async (file: File) => {
    setUploadingBanner(true);
    try {
      const url = await uploadImageFile(file, token);
      setBanForm((prev: any) => ({ ...prev, imageUrl: url }));
      notify('Banner image uploaded.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed', true);
    } finally {
      setUploadingBanner(false);
    }
  };

  const saveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (banForm.id) {
        await apiFetch(`/api/admin/banners/${banForm.id}`, { method: 'PUT', body: JSON.stringify(banForm) }, token);
        notify('Banner updated.');
      } else {
        await apiFetch('/api/admin/banners', { method: 'POST', body: JSON.stringify(banForm) }, token);
        notify('Banner created.');
      }
      setBanForm({ id: null, title: '', subtitle: '', imageUrl: '', ctaLabel: 'Shop Now', ctaLink: '#featured', badgeText: 'FREE COD', bgColor: '#f4b6c2', isActive: true, sortOrder: 0 });
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed', true);
    }
  };

  const deleteBanner = async (id: number) => {
    try {
      await apiFetch(`/api/admin/banners/${id}`, { method: 'DELETE' }, token);
      notify('Banner removed.');
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed', true);
    }
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const sorted = [...form.sections].sort((a, b) => a.order - b.order);
    const target = idx + dir;
    if (target < 0 || target >= sorted.length) return;
    const tmp = sorted[idx];
    sorted[idx] = sorted[target];
    sorted[target] = tmp;
    setForm({ ...form, sections: sorted.map((s, i) => ({ ...s, order: i + 1 })) });
  };

  const saveHeroProducts = async () => {
    setSavingHero(true);
    try {
      await apiFetch(
        '/api/admin/hero-products',
        { method: 'PUT', body: JSON.stringify({ productIds: heroIds }) },
        token,
      );
      notify(`Hero banner updated (${heroIds.length} products).`);
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save hero banner', true);
    } finally {
      setSavingHero(false);
    }
  };

  const addHeroProduct = () => {
    const idNum = Number(heroPickId);
    if (!idNum || heroIds.includes(idNum)) return;
    setHeroIds([...heroIds, idNum]);
    setHeroPickId('');
  };

  const moveHero = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= heroIds.length) return;
    const next = [...heroIds];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    setHeroIds(next);
  };

  const availableForHero = products.filter((p) => !heroIds.includes(p.id));
  const productById = new Map(products.map((p) => [p.id, p]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Store Customization</h2>
          <p className="text-sm text-slate-500">Edit your top hero banner products, logo, announcement bar, homepage sections, footer, and banners live.</p>
        </div>
        <button
          type="button"
          onClick={saveSettings}
          disabled={saving}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#008060] px-5 text-sm font-semibold text-white hover:bg-[#006e52]"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          Save changes
        </button>
      </div>

      {/* Top Hero Banner Products Manager */}
      <div className="rounded-xl border-2 border-amber-300 bg-amber-50/40 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Top Hero Banner Products ({heroIds.length} selected)
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              ONLY products added here will appear in the top homepage banner slider. You can add 8, 10, or more products and reorder them freely.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {heroIds.length > 0 && (
              <button
                type="button"
                onClick={() => setHeroIds([])}
                className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Clear all
              </button>
            )}
            <button
              type="button"
              disabled={savingHero}
              onClick={saveHeroProducts}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#000000] px-4 text-xs font-bold text-[#FFC107] hover:bg-slate-800 disabled:opacity-50"
            >
              {savingHero ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              Save Hero Banner
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <select
            value={heroPickId}
            onChange={(e) => setHeroPickId(e.target.value)}
            className="h-10 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="">Select a product to add to the top banner...</option>
            {availableForHero.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({formatAEDFull(p.effectivePriceFils)}){p.status !== 'active' ? ` [${p.status}]` : ''}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={addHeroProduct}
            disabled={!heroPickId}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#FFC107] px-4 text-xs font-extrabold text-[#000000] hover:bg-[#e5ad00] disabled:opacity-45"
          >
            <Plus className="h-4 w-4" />
            Add to Hero
          </button>
        </div>

        {heroIds.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-amber-300 bg-white p-5 text-center text-xs font-medium text-slate-500">
            No products selected — the top hero banner will stay hidden on your storefront until you add products here and click Save Hero Banner.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {heroIds.map((pid, idx) => {
              const p = productById.get(pid);
              if (!p) return null;
              return (
                <div
                  key={pid}
                  className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-2.5 shadow-xs"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-slate-900 text-[11px] font-bold text-[#FFC107]">
                    {idx + 1}
                  </span>
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md bg-slate-100 p-1">
                    {p.images[0]?.url ? (
                      <img src={p.images[0].url} alt={p.title} className="h-full w-full object-contain" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="text-[9px] font-bold text-slate-400">IMG</span>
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
                      className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-50 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveHero(idx, 1)}
                      disabled={idx === heroIds.length - 1}
                      title="Move down"
                      className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-50 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeroIds(heroIds.filter((x) => x !== pid))}
                      title="Remove from banner"
                      className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50"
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

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Branding & Announcement */}
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-sm">
          <h3 className="font-bold text-slate-900">Brand &amp; Announcement Bar</h3>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Store Name</label>
            <input value={form.storeName} onChange={(e) => setForm({ ...form, storeName: e.target.value })} className="h-10 w-full rounded-lg border border-slate-300 px-3" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Website Title</label>
            <input value={form.websiteTitle} onChange={(e) => setForm({ ...form, websiteTitle: e.target.value })} className="h-10 w-full rounded-lg border border-slate-300 px-3" />
          </div>
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-600">Store Logo</label>
            <ImageDropZone
              compact
              uploading={uploadingLogo}
              onFiles={(files) => {
                const f = Array.from(files)[0];
                if (f) handleLogoUpload(f);
              }}
              label="Drag & drop store logo, or click to upload"
            />
            {form.logoUrl && (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2">
                <img src={form.logoUrl} alt="Logo preview" className="h-10 w-auto max-w-[120px] rounded object-contain" referrerPolicy="no-referrer" />
                <button
                  type="button"
                  onClick={() => setForm({ ...form, logoUrl: '' })}
                  className="text-xs font-semibold text-red-600 hover:underline"
                >
                  Remove logo
                </button>
              </div>
            )}
            <input value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} placeholder="Or paste logo URL (optional)" className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs" />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input type="checkbox" checked={form.announcementEnabled} onChange={(e) => setForm({ ...form, announcementEnabled: e.target.checked })} />
            Show top announcement bar
          </label>
          <input value={form.announcementText} onChange={(e) => setForm({ ...form, announcementText: e.target.value })} className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs" />
          <label className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2.5 text-xs font-semibold text-slate-800">
            <span>Show Grand Opening Gate Intro (plays once per visit)</span>
            <input
              type="checkbox"
              checked={form.openingGateEnabled !== false}
              onChange={(e) => setForm({ ...form, openingGateEnabled: e.target.checked })}
            />
          </label>
        </div>

        {/* Contact & Footer */}
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-sm">
          <h3 className="font-bold text-slate-900">Contact &amp; Footer Content</h3>
          <input value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} placeholder="Contact Email" className="h-10 w-full rounded-lg border border-slate-300 px-3" />
          <input value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} placeholder="Contact Phone" className="h-10 w-full rounded-lg border border-slate-300 px-3" />
          <input value={form.contactAddress} onChange={(e) => setForm({ ...form, contactAddress: e.target.value })} placeholder="UAE Address" className="h-10 w-full rounded-lg border border-slate-300 px-3" />
          <textarea rows={2} value={form.footerAbout} onChange={(e) => setForm({ ...form, footerAbout: e.target.value })} placeholder="Footer description" className="w-full rounded-lg border border-slate-300 p-2.5 text-xs" />
          <input value={form.footerCopyright} onChange={(e) => setForm({ ...form, footerCopyright: e.target.value })} placeholder="Copyright line" className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs" />
        </div>
      </div>

      {/* Section Order */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="mb-3 text-sm font-bold text-slate-900">Homepage Section Order &amp; Visibility</h3>
        <div className="space-y-2">
          {[...form.sections]
            .sort((a, b) => a.order - b.order)
            .map((sec, idx, arr) => (
              <div key={sec.id} className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm">
                <label className="flex items-center gap-3 font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={sec.enabled}
                    onChange={(e) => {
                      const next = form.sections.map((s) => (s.id === sec.id ? { ...s, enabled: e.target.checked } : s));
                      setForm({ ...form, sections: next });
                    }}
                  />
                  <span>{sec.label}</span>
                </label>
                <div className="flex items-center gap-1">
                  <button type="button" disabled={idx === 0} onClick={() => moveSection(idx, -1)} className="rounded p-1 hover:bg-slate-200 disabled:opacity-30">
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button type="button" disabled={idx === arr.length - 1} onClick={() => moveSection(idx, 1)} className="rounded p-1 hover:bg-slate-200 disabled:opacity-30">
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
        </div>
      </div>

      {/* Banners Manager */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form onSubmit={saveBanner} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-sm lg:col-span-5">
          <h3 className="font-bold text-slate-900">{banForm.id ? 'Edit banner' : 'Add homepage banner'}</h3>
          <input required value={banForm.title} onChange={(e) => setBanForm({ ...banForm, title: e.target.value })} placeholder="Banner heading" className="h-10 w-full rounded-lg border border-slate-300 px-3" />
          <textarea rows={2} value={banForm.subtitle} onChange={(e) => setBanForm({ ...banForm, subtitle: e.target.value })} placeholder="Banner description" className="w-full rounded-lg border border-slate-300 p-2.5 text-xs" />
          <div className="space-y-2">
            <ImageDropZone
              compact
              uploading={uploadingBanner}
              onFiles={(files) => {
                const f = Array.from(files)[0];
                if (f) handleBannerUpload(f);
              }}
              label="Drag & drop banner image, or click to upload"
            />
            {banForm.imageUrl && (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2">
                <img src={banForm.imageUrl} alt="Banner preview" className="h-12 w-16 rounded object-contain" referrerPolicy="no-referrer" />
                <button
                  type="button"
                  onClick={() => setBanForm({ ...banForm, imageUrl: '' })}
                  className="text-xs font-semibold text-red-600 hover:underline"
                >
                  Remove image
                </button>
              </div>
            )}
            <input value={banForm.imageUrl} onChange={(e) => setBanForm({ ...banForm, imageUrl: e.target.value })} placeholder="Or paste image URL (optional)" className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input value={banForm.ctaLabel} onChange={(e) => setBanForm({ ...banForm, ctaLabel: e.target.value })} placeholder="Button label" className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs" />
            <input value={banForm.ctaLink} onChange={(e) => setBanForm({ ...banForm, ctaLink: e.target.value })} placeholder="#featured" className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input value={banForm.badgeText} onChange={(e) => setBanForm({ ...banForm, badgeText: e.target.value })} placeholder="Badge text" className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs" />
            <input type="color" value={banForm.bgColor} onChange={(e) => setBanForm({ ...banForm, bgColor: e.target.value })} className="h-9 w-full rounded-lg border border-slate-300 p-0.5" />
          </div>
          <button type="submit" className="h-10 w-full rounded-lg bg-[#008060] font-semibold text-white hover:bg-[#006e52]">
            {banForm.id ? 'Update banner' : 'Add banner'}
          </button>
        </form>

        <div className="space-y-3 lg:col-span-7">
          {banners.map((b) => (
            <div key={b.id} className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="flex h-16 w-24 shrink-0 items-center justify-center rounded-lg p-1" style={{ backgroundColor: b.bgColor }}>
                {b.imageUrl && <img src={b.imageUrl} alt={b.title} className="h-full w-full object-contain" referrerPolicy="no-referrer" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold text-slate-900">{b.title}</div>
                <div className="truncate text-xs text-slate-500">{b.subtitle}</div>
              </div>
              <div className="flex gap-1">
                <button type="button" onClick={() => setBanForm(b)} className="rounded p-1.5 hover:bg-slate-100"><Edit3 className="h-4 w-4" /></button>
                <button type="button" onClick={() => deleteBanner(b.id)} className="rounded p-1.5 hover:bg-red-50"><Trash2 className="h-4 w-4 text-red-600" /></button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============================
   WHATSAPP & GENERAL SETTINGS
   ============================ */
export function AdminSettingsPanel({
  mode,
  settings,
  token,
  onChanged,
  notify,
}: {
  mode: 'whatsapp' | 'general';
  settings: StoreSettings;
  token: string;
  onChanged: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [form, setForm] = useState<StoreSettings>(settings);
  const [shippingAed, setShippingAed] = useState((settings.shippingFeeFils / 100).toFixed(2));
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const selectedCurr = getCurrencyByCode(form.currency);
      const labelToUse = (form.currencyLabel || selectedCurr.label).trim() || selectedCurr.code;
      const payload = {
        ...form,
        currency: selectedCurr.code,
        currencyLabel: labelToUse,
        shippingFeeFils: Math.max(0, Math.round((Number(shippingAed) || 0) * 100)),
      };
      await apiFetch('/api/admin/settings', { method: 'PUT', body: JSON.stringify(payload) }, token);
      setActiveCurrency(labelToUse, selectedCurr.decimals, selectedCurr.code);
      notify(mode === 'whatsapp' ? 'WhatsApp settings saved.' : `Settings saved! Active currency: ${selectedCurr.code}`);
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed', true);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/change-password', { method: 'POST', body: JSON.stringify({ currentPassword: curPw, newPassword: newPw }) }, token);
      setCurPw('');
      setNewPw('');
      notify('Admin password updated securely.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not change password', true);
    }
  };

  if (mode === 'whatsapp') {
    const waUrl = buildWhatsAppUrl(form.whatsapp.phone, form.whatsapp.defaultMessage);
    return (
      <form onSubmit={save} className="max-w-xl space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-sm">
        <h2 className="text-xl font-bold text-slate-900">WhatsApp Support Button</h2>
        <p className="text-xs text-slate-500">Updates across the entire storefront immediately using official click-to-chat links.</p>
        <label className="flex items-center gap-2 font-semibold">
          <input
            type="checkbox"
            checked={form.whatsapp.enabled}
            onChange={(e) => setForm({ ...form, whatsapp: { ...form.whatsapp, enabled: e.target.checked } })}
          />
          Enable floating WhatsApp button
        </label>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">WhatsApp Phone (country code, digits only)</label>
          <input
            value={form.whatsapp.phone}
            onChange={(e) => setForm({ ...form, whatsapp: { ...form.whatsapp, phone: e.target.value } })}
            placeholder="971500000000"
            className="h-10 w-full rounded-lg border border-slate-300 px-3"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Default Message</label>
          <textarea
            rows={3}
            value={form.whatsapp.defaultMessage}
            onChange={(e) => setForm({ ...form, whatsapp: { ...form.whatsapp, defaultMessage: e.target.value } })}
            className="w-full rounded-lg border border-slate-300 p-3"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Position</label>
          <select
            value={form.whatsapp.position}
            onChange={(e) =>
              setForm({
                ...form,
                whatsapp: { ...form.whatsapp, position: e.target.value === 'bottom-left' ? 'bottom-left' : 'bottom-right' },
              })
            }
            className="h-10 w-full rounded-lg border border-slate-300 px-3"
          >
            <option value="bottom-right">Bottom Right</option>
            <option value="bottom-left">Bottom Left</option>
          </select>
        </div>
        <div className="flex items-center justify-between pt-2">
          <a href={waUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#008060] hover:underline">
            Test link <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <button type="submit" className="h-10 rounded-lg bg-[#008060] px-5 font-semibold text-white hover:bg-[#006e52]">
            Save WhatsApp settings
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="grid max-w-4xl grid-cols-1 gap-5 md:grid-cols-2">
      <form onSubmit={save} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-sm">
        <h2 className="text-lg font-bold text-slate-900">Store Currency &amp; Shipping</h2>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            Country &amp; Currency ({GLOBAL_CURRENCIES.length} Countries Available)
          </label>
          <select
            value={form.currency || 'AED'}
            onChange={(e) => {
              const opt = getCurrencyByCode(e.target.value);
              setForm({
                ...form,
                currency: opt.code,
                currencyLabel: opt.label,
              });
            }}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-medium text-slate-900"
          >
            {GLOBAL_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.country} — {c.code} ({c.symbol})
              </option>
            ))}
          </select>
          <p className="mt-1 text-[11px] text-slate-500">
            Selected label: <strong>{form.currencyLabel || form.currency || 'AED'}</strong> — Save karne ke baad poori website par yahi currency show hogi.
          </p>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Currency Display Style</label>
          <div className="flex gap-2">
            {(() => {
              const cur = getCurrencyByCode(form.currency);
              return (
                <>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, currencyLabel: cur.code })}
                    className={`h-9 flex-1 rounded-lg border text-xs font-bold transition ${
                      (form.currencyLabel || cur.code) === cur.code
                        ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Code ({cur.code} 99)
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, currencyLabel: cur.symbol })}
                    className={`h-9 flex-1 rounded-lg border text-xs font-bold transition ${
                      form.currencyLabel === cur.symbol && cur.symbol !== cur.code
                        ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Symbol ({cur.symbol} 99)
                  </button>
                </>
              );
            })()}
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            Shipping Charge ({form.currencyLabel || form.currency || 'AED'}, default 0 for FREE)
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={shippingAed}
            onChange={(e) => setShippingAed(e.target.value)}
            className="h-10 w-full rounded-lg border border-slate-300 px-3"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Free Delivery Label</label>
          <input value={form.freeDeliveryLabel} onChange={(e) => setForm({ ...form, freeDeliveryLabel: e.target.value })} className="h-10 w-full rounded-lg border border-slate-300 px-3" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">COD Badge Text</label>
          <input value={form.codBadgeText} onChange={(e) => setForm({ ...form, codBadgeText: e.target.value })} className="h-10 w-full rounded-lg border border-slate-300 px-3" />
        </div>
        <button type="submit" className="h-10 w-full rounded-lg bg-[#008060] font-semibold text-white hover:bg-[#006e52]">
          Save general settings
        </button>
      </form>

      <form onSubmit={changePassword} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-sm">
        <h2 className="text-lg font-bold text-slate-900">Admin Password</h2>
        <p className="text-xs text-slate-500">Passwords are hashed with scrypt on the server. Note: if ADMIN_PASSWORD env var is set in Secrets, it overrides the database password.</p>
        <input
          type="password"
          required
          value={curPw}
          onChange={(e) => setCurPw(e.target.value)}
          placeholder="Current password"
          className="h-10 w-full rounded-lg border border-slate-300 px-3"
        />
        <input
          type="password"
          required
          minLength={8}
          value={newPw}
          onChange={(e) => setNewPw(e.target.value)}
          placeholder="New password (min 8 characters)"
          className="h-10 w-full rounded-lg border border-slate-300 px-3"
        />
        <button type="submit" className="h-10 w-full rounded-lg bg-slate-900 font-semibold text-white hover:bg-slate-800">
          Update password
        </button>
      </form>
    </div>
  );
}
