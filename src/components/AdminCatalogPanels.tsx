import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  Gift,
  Loader2,
  MessageCircle,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiFetch, buildWhatsAppUrl, uploadImageFile } from '../lib/api';
import {
  importProductsFromCsvRows,
  type CsvImportRow,
} from '../lib/firebaseStore';
import {
  buildComebackWhatsAppMessage,
  buildComebackWhatsAppUrl,
  computeComebackExpiryIso,
  computeCouponAnalytics,
  DEFAULT_COMEBACK_EXPIRY_DAYS,
  formatComebackRuleSummary,
  formatShortExpiryDate,
  getDaysRemaining,
} from '../shared/comebackCoupon';
import { getCurrencyByCode, GLOBAL_CURRENCIES } from '../shared/currencies';
import { ImageDropZone } from './ImageDropZone';
import {
  formatAEDFull,
  setActiveCurrency,
  type Banner,
  type BundleOffer,
  type Category,
  type DiscountCode,
  type Order,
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
  const [importingCsvFile, setImportingCsvFile] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');

  const parseCsvMatrix = (text: string): string[][] => {
    const rows: string[][] = [];
    let row: string[] = [];
    let cell = '';
    let inQuotes = false;
    const clean = text.replace(/^\uFEFF/, '');
    for (let i = 0; i < clean.length; i += 1) {
      const ch = clean[i];
      if (inQuotes) {
        if (ch === '"' && clean[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell);
        cell = '';
      } else if (ch === '\r' && clean[i + 1] === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
        i += 1;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
    if (cell.length > 0 || row.length > 0) {
      row.push(cell);
      rows.push(row);
    }
    return rows.filter((r) => r.some((c) => c.trim().length > 0));
  };

  const handleImportCsvFile = async (file: File) => {
    setImportingCsvFile(true);
    try {
      const text = await file.text();
      const matrix = parseCsvMatrix(text);
      if (matrix.length < 2) {
        throw new Error('CSV file must include a header row and at least one product row.');
      }
      const headers = matrix[0].map((h) => h.trim().toLowerCase());
      const col = (...names: string[]) => {
        for (const name of names) {
          const idx = headers.indexOf(name.toLowerCase());
          if (idx >= 0) return idx;
        }
        return -1;
      };

      const iHandle = col('handle', 'slug');
      const iTitle = col('title', 'name', 'product title', 'product name');
      const iDesc = col('body (html)', 'description', 'product description');
      const iCat = col('product category', 'category', 'collection', 'type', 'product type');
      const iTags = col('tags');
      const iSku = col('variant sku', 'sku');
      const iPrice = col('variant price', 'price', 'sale price');
      const iCompare = col('variant compare at price', 'compare at price', 'regular price', 'original price');
      const iStock = col('variant inventory qty', 'stock', 'inventory', 'quantity', 'qty');
      const iImg = col('image src', 'image', 'image url', 'images');
      const iStatus = col('status');

      if (iTitle < 0 && iHandle < 0) {
        throw new Error('Could not find a "Title" or "Handle" column in the CSV header.');
      }

      const grouped = new Map<string, CsvImportRow>();
      for (const r of matrix.slice(1)) {
        const handle = iHandle >= 0 ? (r[iHandle] || '').trim() : '';
        const title = iTitle >= 0 ? (r[iTitle] || '').trim() : '';
        const imgUrl = iImg >= 0 ? (r[iImg] || '').trim() : '';
        const key = (handle || title).toLowerCase();
        if (!key) continue;

        const existing = grouped.get(key);
        if (existing) {
          if (imgUrl && !existing.imageUrls.includes(imgUrl)) {
            existing.imageUrls.push(imgUrl);
          }
          if (!existing.title && title) existing.title = title;
          continue;
        }

        if (!title) continue;
        const rawPrice = iPrice >= 0 ? Number(String(r[iPrice] || '').replace(/[^\d.]/g, '')) : 0;
        const rawCompare = iCompare >= 0 ? Number(String(r[iCompare] || '').replace(/[^\d.]/g, '')) : 0;
        const hasSale = Number.isFinite(rawCompare) && rawCompare > rawPrice && rawPrice > 0;
        const regularPriceAed = hasSale ? rawCompare : Number.isFinite(rawPrice) ? rawPrice : 0;
        const salePriceAed = hasSale ? rawPrice : null;

        const rawCat = iCat >= 0 ? (r[iCat] || '').trim() : '';
        const category = rawCat.includes('>') ? rawCat.split('>').pop()?.trim() || rawCat : rawCat;
        const tags =
          iTags >= 0
            ? String(r[iTags] || '')
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean)
            : [];
        const rawStatus = iStatus >= 0 ? String(r[iStatus] || '').trim().toLowerCase() : 'active';
        const status: ProductStatus =
          rawStatus === 'draft' || rawStatus === 'archived' ? rawStatus : 'active';

        grouped.set(key, {
          title,
          slug: handle || undefined,
          sku: iSku >= 0 ? (r[iSku] || '').trim() : '',
          description: iDesc >= 0 ? (r[iDesc] || '').trim() : '',
          category,
          regularPriceAed,
          salePriceAed,
          stockQty: iStock >= 0 ? Number(String(r[iStock] || '').replace(/[^\d-]/g, '')) : 50,
          tags,
          imageUrls: imgUrl ? [imgUrl] : [],
          status,
        });
      }

      const rows = Array.from(grouped.values());
      const res = await importProductsFromCsvRows(rows);
      notify(
        `CSV imported: ${res.importedProducts} products added/updated & ${res.createdCategories} new categories created.`,
      );
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to import CSV file', true);
    } finally {
      setImportingCsvFile(false);
    }
  };

  const handleExportProductsCsv = () => {
    try {
      if (products.length === 0) {
        notify('No products available to export.', true);
        return;
      }
      const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const categoryById = new Map(categories.map((c) => [c.id, c.name]));
      const headers = [
        'Handle',
        'Title',
        'Body (HTML)',
        'Product Category',
        'Tags',
        'Variant SKU',
        'Variant Price',
        'Variant Compare At Price',
        'Variant Inventory Qty',
        'Image Src',
        'Status',
      ];
      const rows: string[] = [headers.map(esc).join(',')];

      for (const p of products) {
        const hasSale =
          p.salePriceFils !== null &&
          p.salePriceFils < p.regularPriceFils &&
          p.regularPriceFils > 0;
        const priceAed = (p.effectivePriceFils / 100).toFixed(2);
        const compareAtAed = hasSale ? (p.regularPriceFils / 100).toFixed(2) : '';
        const catName = p.categoryId ? categoryById.get(p.categoryId) || p.categoryName || '' : p.categoryName || '';
        const tagsStr = Array.isArray(p.tags) ? p.tags.join(', ') : '';
        const primaryImg = p.images[0]?.url || '';

        rows.push(
          [
            p.slug || '',
            p.title || '',
            p.description || p.shortDesc || '',
            catName,
            tagsStr,
            p.sku || '',
            priceAed,
            compareAtAed,
            p.stockQty ?? 0,
            primaryImg,
            p.status || 'active',
          ]
            .map(esc)
            .join(','),
        );

        // Additional images as Shopify-compatible continuation rows
        for (let i = 1; i < p.images.length; i += 1) {
          const extraUrl = p.images[i]?.url || '';
          if (!extraUrl) continue;
          rows.push([p.slug || '', '', '', '', '', '', '', '', '', extraUrl, ''].map(esc).join(','));
        }
      }

      const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'mart-dubai-products.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify(`Exported ${products.length} products to mart-dubai-products.csv.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to export CSV', true);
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
          <button
            type="button"
            onClick={handleExportProductsCsv}
            disabled={products.length === 0}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-[#0A0A0A] shadow-xs transition hover:border-[#0A0A0A] hover:bg-slate-50 disabled:opacity-45"
          >
            <Download className="h-4 w-4 text-slate-700" />
            Export CSV
          </button>
          <label
            className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-[#0A0A0A] shadow-xs transition hover:border-[#0A0A0A] hover:bg-slate-50 ${
              importingCsvFile ? 'pointer-events-none opacity-60' : ''
            }`}
          >
            {importingCsvFile ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            )}
            {importingCsvFile ? 'Importing CSV...' : 'Import CSV File'}
            <input
              type="file"
              accept=".csv,text/csv"
              disabled={importingCsvFile}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImportCsvFile(file);
                e.target.value = '';
              }}
            />
          </label>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0A0A0A] px-4 text-sm font-bold text-white transition hover:bg-black/85"
          >
            <Plus className="h-4 w-4 text-[#FFC107]" />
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
          <p className="text-sm text-slate-500">Add, edit, reorder, and upload images for your storefront collections.</p>
        </div>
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
   DISCOUNTS / COUPONS + COMEBACK ANALYTICS
   ============================ */
export function AdminDiscountsPanel({
  discounts,
  orders = [],
  products,
  categories,
  storeName = 'MART DUBAI.SHOP',
  token,
  onChanged,
  notify,
}: {
  discounts: DiscountCode[];
  orders?: Order[];
  products: Product[];
  categories: Category[];
  storeName?: string;
  token: string;
  onChanged: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const empty = {
    id: null,
    code: '',
    type: 'percent' as 'percent' | 'fixed' | 'tiered_comeback',
    value: '10',
    minOrderAed: '0',
    maxDiscountAed: '',
    tierStepAed: '100',
    tierBonusAed: '20',
    expiryDays: String(DEFAULT_COMEBACK_EXPIRY_DAYS),
    expiresAt: '',
    usageLimit: '',
    customerName: '',
    scope: 'all' as 'all' | 'products' | 'categories',
    scopeIds: [] as number[],
    isActive: true,
  };
  const [form, setForm] = useState<any>(empty);
  const [filterMode, setFilterMode] = useState<'all' | 'comeback' | 'manual' | 'active' | 'used' | 'expired'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const analytics = computeCouponAnalytics(orders, discounts);
  const orderByNumber = new Map<string, Order>();
  for (const o of orders) {
    orderByNumber.set(String(o.orderNumber || '').toUpperCase(), o);
  }

  const filteredDiscounts = discounts.filter((d) => {
    const isComeback = Boolean(d.isComebackCoupon || d.type === 'tiered_comeback');
    const daysLeft = getDaysRemaining(d.expiresAt);
    const isExpired = daysLeft !== null && daysLeft < 0;
    const isLimitReached =
      d.usageLimit !== null &&
      d.usageLimit !== undefined &&
      Number(d.usageLimit) > 0 &&
      Number(d.usedCount || 0) >= Number(d.usageLimit);
    const isUsed = Number(d.usedCount || 0) > 0 || (analytics.perCoupon[d.code]?.ordersCount || 0) > 0;
    if (filterMode === 'comeback') return isComeback;
    if (filterMode === 'manual') return !isComeback;
    if (filterMode === 'active') return d.isActive && !isExpired && !isLimitReached;
    if (filterMode === 'used') return isUsed;
    if (filterMode === 'expired') return isExpired;
    return true;
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const isTiered = form.type === 'tiered_comeback';
      const payload = {
        code: form.code.trim().toUpperCase(),
        type: form.type,
        value:
          form.type === 'percent'
            ? Math.round(Number(form.value) || 0)
            : Math.round((Number(form.value) || (isTiered ? 20 : 0)) * 100),
        minOrderFils: Math.round((Number(form.minOrderAed) || (isTiered ? 100 : 0)) * 100),
        maxDiscountFils: form.maxDiscountAed ? Math.round(Number(form.maxDiscountAed) * 100) : null,
        tierStepFils: isTiered ? Math.round((Number(form.tierStepAed) || 100) * 100) : null,
        tierBonusFils: isTiered ? Math.round((Number(form.tierBonusAed) || 20) * 100) : null,
        customerName: isTiered && form.customerName ? String(form.customerName).trim() : null,
        expiresAt:
          isTiered && !form.expiresAt
            ? computeComebackExpiryIso(Number(form.expiryDays) || DEFAULT_COMEBACK_EXPIRY_DAYS)
            : form.expiresAt || null,
        usageLimit: form.usageLimit ? Math.round(Number(form.usageLimit)) : isTiered ? 1 : null,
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

  const handleMarkWhatsAppSent = async (d: DiscountCode) => {
    try {
      await apiFetch(`/api/admin/discounts/${d.id}/whatsapp-sent`, { method: 'POST' }, token);
      await onChanged();
      notify(`Marked ${d.code} as sent on WhatsApp.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not mark sent', true);
    }
  };

  const handleCopyMessage = async (d: DiscountCode) => {
    const msg = buildComebackWhatsAppMessage({
      customerName: d.customerName || 'Valued Customer',
      code: d.code,
      expiresAt: d.expiresAt,
      storeName,
      storeUrl: 'https://martdubai.shop',
      minOrderFils: d.minOrderFils,
      baseDiscountFils: d.value,
      stepFils: d.tierStepFils,
      stepBonusFils: d.tierBonusFils,
    });
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedCode(d.code);
      window.setTimeout(() => setCopiedCode(null), 1800);
      notify(`Copied WhatsApp message for ${d.code}.`);
    } catch {
      notify('Could not copy message.', true);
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
        <h2 className="text-xl font-bold text-slate-900">Discounts, Comeback Coupons &amp; Sales Tracking</h2>
        <p className="text-sm text-slate-500">
          Each order can generate a unique 7-day single-use comeback coupon (1st product AED 30 off, +AED 20 per extra product, orders above AED 100, Free Delivery). Repeat orders automatically get a fresh name-varied code ready to copy &amp; send.
        </p>
      </div>

      {/* LIVE COUPON vs DIRECT SALES ANALYTICS */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl bg-[#0D0D0F] p-4 text-white shadow-sm ring-1 ring-white/10">
          <div className="text-[11px] font-bold uppercase tracking-wider text-white/60">Working Coupons</div>
          <div className="mt-1.5 text-2xl font-black tabular-nums text-[#FFC107]">{analytics.workingUnusedCoupons}</div>
          <div className="mt-1 text-[11px] text-white/70">
            {analytics.activeCoupons} active · {analytics.usedCoupons} used · {analytics.expiredCoupons} expired
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Sales via Coupons</div>
          <div className="mt-1.5 text-2xl font-black tabular-nums text-emerald-700">{formatAEDFull(analytics.couponSalesFils)}</div>
          <div className="mt-1 text-[11px] font-semibold text-slate-500">
            {analytics.couponOrdersCount} order{analytics.couponOrdersCount === 1 ? '' : 's'} · {analytics.couponSalesSharePct}% of sales
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Direct Sales (No Coupon)</div>
          <div className="mt-1.5 text-2xl font-black tabular-nums text-slate-900">{formatAEDFull(analytics.directSalesFils)}</div>
          <div className="mt-1 text-[11px] font-semibold text-slate-500">
            {analytics.directOrdersCount} order{analytics.directOrdersCount === 1 ? '' : 's'} · {analytics.directSalesSharePct}% of sales
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-900">
            <Gift className="h-3.5 w-3.5" /> Comeback Conversion
          </div>
          <div className="mt-1.5 text-2xl font-black tabular-nums text-slate-900">{analytics.comebackRedemptionRate}%</div>
          <div className="mt-1 text-[11px] font-semibold text-amber-900/80">
            {analytics.comebackUsed} / {analytics.comebackIssued} redeemed · {analytics.comebackPendingWhatsApp} to send
          </div>
        </div>
      </div>

      {/* Revenue Split Bar */}
      {(analytics.couponSalesFils + analytics.directSalesFils > 0) && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <span className="text-slate-700">Coupon Sales vs Direct Orders Split</span>
            <span className="text-slate-500">Total Discount Given: {formatAEDFull(analytics.totalDiscountGivenFils)}</span>
          </div>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-[#FFC107] transition-all"
              style={{ width: `${analytics.couponSalesSharePct}%` }}
              title={`Coupon Sales: ${analytics.couponSalesSharePct}%`}
            />
            <div
              className="h-full bg-[#0A0A0A] transition-all"
              style={{ width: `${analytics.directSalesSharePct}%` }}
              title={`Direct Sales: ${analytics.directSalesSharePct}%`}
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#FFC107]" /> Coupon ({analytics.couponSalesSharePct}%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#0A0A0A]" /> Direct ({analytics.directSalesSharePct}%)
            </span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form onSubmit={handleSave} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-sm lg:col-span-4">
          <h3 className="font-bold text-slate-900">{form.id ? 'Edit coupon' : 'Create coupon'}</h3>
          <input
            required
            placeholder="Code (e.g. UAE15 or ALI-CB7D)"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono font-bold uppercase"
          />
          <select
            value={form.type}
            onChange={(e) => {
              const nextType = e.target.value;
              if (nextType === 'tiered_comeback') {
                setForm({
                  ...form,
                  type: nextType,
                  value: '30',
                  minOrderAed: '100',
                  tierStepAed: '100',
                  tierBonusAed: '20',
                  expiryDays: '7',
                  usageLimit: '1',
                });
              } else {
                setForm({ ...form, type: nextType });
              }
            }}
            className="h-10 w-full rounded-lg border border-slate-300 px-2.5 font-semibold"
          >
            <option value="percent">Percentage (%)</option>
            <option value="fixed">Fixed Price (AED)</option>
            <option value="tiered_comeback">Comeback Offer (AED 30 1st + AED 20/extra + Free Delivery)</option>
          </select>

          {form.type === 'tiered_comeback' ? (
            <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs">
              <p className="font-bold text-amber-950">
                1st prod → AED {form.value || 30} off · +AED {form.tierBonusAed || 20}/extra prod · Min AED {form.minOrderAed || 100}+ · Free Delivery
              </p>
              <div className="grid grid-cols-2 gap-2">
                <label className="font-semibold text-slate-700">
                  Min Order (AED)
                  <input
                    type="number"
                    min="1"
                    value={form.minOrderAed}
                    onChange={(e) => setForm({ ...form, minOrderAed: e.target.value })}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5"
                  />
                </label>
                <label className="font-semibold text-slate-700">
                  1st Product Off (AED)
                  <input
                    type="number"
                    min="1"
                    value={form.value}
                    onChange={(e) => setForm({ ...form, value: e.target.value })}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5"
                  />
                </label>
                <label className="font-semibold text-slate-700">
                  Extra Product Off (AED)
                  <input
                    type="number"
                    min="0"
                    value={form.tierBonusAed}
                    onChange={(e) => setForm({ ...form, tierBonusAed: e.target.value })}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5"
                  />
                </label>
                <label className="font-semibold text-slate-700">
                  Max Uses (1 = single)
                  <input
                    type="number"
                    min="1"
                    value={form.usageLimit || '1'}
                    onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="font-semibold text-slate-700">
                  Expiry (7–10 days)
                  <select
                    value={form.expiryDays}
                    onChange={(e) => setForm({ ...form, expiryDays: e.target.value, expiresAt: '' })}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2"
                  >
                    <option value="7">7 Days (Default)</option>
                    <option value="8">8 Days</option>
                    <option value="9">9 Days</option>
                    <option value="10">10 Days (Max)</option>
                  </select>
                </label>
                <label className="font-semibold text-slate-700">
                  Customer Name
                  <input
                    value={form.customerName}
                    onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                    placeholder="Optional"
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5"
                  />
                </label>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                type="number"
                min="1"
                step={form.type === 'percent' ? '1' : '0.01'}
                value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })}
                placeholder={form.type === 'percent' ? '10%' : 'AED 20'}
                className="h-10 rounded-lg border border-slate-300 px-3"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.minOrderAed}
                onChange={(e) => setForm({ ...form, minOrderAed: e.target.value })}
                placeholder="Min order (AED)"
                className="h-10 rounded-lg border border-slate-300 px-3"
              />
            </div>
          )}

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
              placeholder="Usage limit (1 = once)"
              className="h-10 rounded-lg border border-slate-300 px-3 text-xs"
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
            <button type="submit" className="h-10 flex-1 rounded-lg bg-[#0A0A0A] font-bold text-[#FFC107] hover:bg-black/85">
              {form.id ? 'Update coupon' : 'Create coupon'}
            </button>
            {form.id && (
              <button type="button" onClick={() => setForm(empty)} className="h-10 rounded-lg border border-slate-300 px-3 font-semibold">
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="space-y-3 lg:col-span-8">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all' as const, label: `All (${discounts.length})` },
              { id: 'comeback' as const, label: `Comeback (${analytics.comebackIssued})` },
              { id: 'manual' as const, label: `Manual (${Math.max(0, discounts.length - analytics.comebackIssued)})` },
              { id: 'active' as const, label: `Active (${analytics.activeCoupons})` },
              { id: 'used' as const, label: `Used (${analytics.usedCoupons})` },
              { id: 'expired' as const, label: `Expired (${analytics.expiredCoupons})` },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilterMode(pill.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  filterMode === pill.id
                    ? 'bg-[#0A0A0A] text-[#FFC107]'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-3.5 py-3">Code / Customer</th>
                  <th className="px-3.5 py-3">Offer &amp; Expiry</th>
                  <th className="px-3.5 py-3">Uses / Sales</th>
                  <th className="px-3.5 py-3">WhatsApp</th>
                  <th className="px-3.5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDiscounts.map((d) => {
                  const isComeback = Boolean(d.isComebackCoupon || d.type === 'tiered_comeback');
                  const stats = analytics.perCoupon[d.code] || { ordersCount: 0, salesFils: 0, discountGivenFils: 0 };
                  const daysLeft = getDaysRemaining(d.expiresAt);
                  const isExpired = daysLeft !== null && daysLeft < 0;
                  const sourceOrder = d.sourceOrderNumber ? orderByNumber.get(d.sourceOrderNumber.toUpperCase()) : undefined;
                  const waMsg = buildComebackWhatsAppMessage({
                    customerName: d.customerName || sourceOrder?.customerName || 'Valued Customer',
                    code: d.code,
                    expiresAt: d.expiresAt,
                    storeName,
                    storeUrl: 'https://martdubai.shop',
                    minOrderFils: d.minOrderFils,
                    baseDiscountFils: d.value,
                    stepFils: d.tierStepFils,
                    stepBonusFils: d.tierBonusFils,
                  });
                  const waUrl = sourceOrder?.customerPhone ? buildComebackWhatsAppUrl(sourceOrder.customerPhone, waMsg) : '';

                  return (
                    <tr key={d.id} className="hover:bg-slate-50/60">
                      <td className="px-3.5 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-sm font-black text-slate-900">{d.code}</span>
                          {isComeback && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                              Comeback
                            </span>
                          )}
                        </div>
                        {(d.customerName || d.sourceOrderNumber) && (
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {d.customerName || ''}
                            {d.sourceOrderNumber ? ` · ${d.sourceOrderNumber}` : ''}
                          </div>
                        )}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="font-semibold text-slate-800">
                          {d.type === 'tiered_comeback'
                            ? formatComebackRuleSummary(d)
                            : d.type === 'percent'
                              ? `${d.value}% off`
                              : `${formatAEDFull(d.value)} off`}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                          {d.expiresAt ? (
                            <span
                              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-bold ${
                                isExpired
                                  ? 'bg-red-50 text-red-700'
                                  : daysLeft !== null && daysLeft <= 2
                                    ? 'bg-orange-50 text-orange-700'
                                    : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              <Clock className="h-3 w-3" />
                              {isExpired
                                ? 'Expired'
                                : `${daysLeft}d left (${formatShortExpiryDate(d.expiresAt)})`}
                            </span>
                          ) : (
                            <span className="text-slate-400">No expiry</span>
                          )}
                          <span
                            className={`rounded px-1.5 py-0.5 font-bold ${
                              !d.isActive
                                ? 'bg-slate-100 text-slate-500'
                                : isExpired
                                  ? 'bg-red-50 text-red-600'
                                  : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {!d.isActive ? 'Disabled' : isExpired ? 'Expired' : 'Active'}
                          </span>
                        </div>
                      </td>
                      <td className="px-3.5 py-3 tabular-nums">
                        <div className="font-bold text-slate-900">
                          {d.usedCount}{d.usageLimit ? ` / ${d.usageLimit}` : ''} uses
                        </div>
                        <div className="mt-0.5 text-[11px] font-semibold text-emerald-700">
                          {stats.salesFils > 0 ? `${formatAEDFull(stats.salesFils)} (${stats.ordersCount} ord)` : 'No orders yet'}
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleCopyMessage(d)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            {copiedCode === d.code ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                            Copy
                          </button>
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => void handleMarkWhatsAppSent(d)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#25D366] px-2.5 py-1.5 text-[11px] font-bold text-white hover:brightness-95"
                            >
                              <MessageCircle className="h-3 w-3" />
                              {d.whatsappSentAt ? 'Resend' : 'Send WA'}
                            </a>
                          )}
                          {d.whatsappSentAt && (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                              Sent
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3.5 py-3 text-right">
                        {confirmDeleteId === d.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button type="button" onClick={() => handleDelete(d)} className="rounded bg-red-600 px-2 py-1 text-[11px] font-bold text-white">Confirm</button>
                            <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded border px-2 py-1 text-[11px] font-semibold">Cancel</button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-0.5">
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
                                  tierStepAed: d.tierStepFils ? String(d.tierStepFils / 100) : '100',
                                  tierBonusAed: d.tierBonusFils !== null && d.tierBonusFils !== undefined ? String(d.tierBonusFils / 100) : '20',
                                  expiryDays: '7',
                                  expiresAt: d.expiresAt ? d.expiresAt.slice(0, 10) : '',
                                  usageLimit: d.usageLimit ? String(d.usageLimit) : '',
                                  customerName: d.customerName || '',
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
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredDiscounts.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-xs text-slate-400">
                      No coupons in this filter yet. Mark a customer order as Delivered to auto-generate their 7-day comeback coupon.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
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

  if (mode === 'whatsapp') {
    const waUrl = buildWhatsAppUrl(form.whatsapp.phone, form.whatsapp.defaultMessage);
    const hasPhone = Boolean(waUrl);
    return (
      <form onSubmit={save} className="max-w-xl space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-900">WhatsApp Support Button</h2>
          <p className="mt-1 text-xs text-slate-500">
            Connects the round WhatsApp icon button in the <strong>Our Story</strong> section and the floating corner button across every page.
          </p>
        </div>

        <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-semibold text-slate-900">
          <input
            type="checkbox"
            checked={form.whatsapp.enabled}
            onChange={(e) => setForm({ ...form, whatsapp: { ...form.whatsapp, enabled: e.target.checked } })}
            className="h-4 w-4 accent-[#25D366]"
          />
          Show floating WhatsApp button on all pages
        </label>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            WhatsApp Number (with country code, e.g. +971501234567)
          </label>
          <input
            value={form.whatsapp.phone}
            onChange={(e) => {
              const nextPhone = e.target.value;
              const wasEmpty = !form.whatsapp.phone.trim();
              setForm({
                ...form,
                whatsapp: {
                  ...form.whatsapp,
                  phone: nextPhone,
                  enabled: wasEmpty && nextPhone.trim().length >= 7 ? true : form.whatsapp.enabled,
                },
              });
            }}
            placeholder="+971501234567"
            className="h-10 w-full rounded-lg border border-slate-300 px-3 font-medium"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Default Message</label>
          <textarea
            rows={3}
            value={form.whatsapp.defaultMessage}
            onChange={(e) => setForm({ ...form, whatsapp: { ...form.whatsapp, defaultMessage: e.target.value } })}
            placeholder="Hi MART DUBAI.SHOP, I have a question about a product."
            className="w-full rounded-lg border border-slate-300 p-3"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Floating Button Position (Desktop)</label>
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
            <option value="bottom-right">Bottom Right (Recommended)</option>
            <option value="bottom-left">Bottom Left</option>
          </select>
        </div>

        {hasPhone && (
          <div
            className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
              form.whatsapp.enabled
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            {form.whatsapp.enabled
              ? `Ready: clicking either round WhatsApp button will open ${waUrl.split('?')[0]}`
              : 'Number added! Turn ON the checkbox above to also show the floating button across all pages.'}
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          {waUrl ? (
            <a href={waUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#008060] hover:underline">
              Test WhatsApp link <ExternalLink className="h-3.5 w-3.5" />
            </a>
          ) : (
            <span className="text-xs text-slate-400">Enter a phone number to test</span>
          )}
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

      <div className="h-fit space-y-3 rounded-xl border border-slate-200 bg-white p-6 text-sm">
        <h2 className="text-lg font-bold text-slate-900">Admin Account Security</h2>
        <p className="text-xs leading-relaxed text-slate-600">
          Your admin dashboard is protected via verified <strong>Google Sign-In</strong> (not a separate store password). To change your password or enable 2-Step Verification, update your authorized Google Account security settings.
        </p>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
          Support Email: Martdubaishop@gmail.com
        </div>
      </div>
    </div>
  );
}
