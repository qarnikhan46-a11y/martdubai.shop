import { useState } from 'react';
import {
  Check,
  Edit3,
  Flame,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  formatAEDFull,
  type DealSection,
  type DealSectionItem,
  type Product,
} from '../shared/types';

const SLOT_PRESETS = [2, 5, 10, 20, 50];

export function AdminDealsPanel({
  dealSections,
  products,
  token,
  onChanged,
  notify,
}: {
  dealSections: DealSection[];
  products: Product[];
  token: string;
  onChanged: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [sectionForm, setSectionForm] = useState<{
    id: number | null;
    title: string;
    subtitle: string;
    slotLimit: number;
    sortOrder: number;
    isActive: boolean;
  } | null>(null);
  const [savingSection, setSavingSection] = useState(false);

  const [addItemFor, setAddItemFor] = useState<number | null>(null);
  const [itemProductId, setItemProductId] = useState<string>('');
  const [itemDealPriceAed, setItemDealPriceAed] = useState<string>('');
  const [itemBadgeText, setItemBadgeText] = useState<string>('HOT DEAL');
  const [addingItem, setAddingItem] = useState(false);

  const [editingItem, setEditingItem] = useState<{
    sectionId: number;
    itemId: number;
    title: string;
    dealPriceAed: string;
    badgeText: string;
  } | null>(null);

  const [confirmDeleteSectionId, setConfirmDeleteSectionId] = useState<number | null>(null);

  const openNewSection = () => {
    setSectionForm({
      id: null,
      title: '',
      subtitle: '',
      slotLimit: 5,
      sortOrder: dealSections.length,
      isActive: true,
    });
  };

  const openEditSection = (sec: DealSection) => {
    setSectionForm({
      id: sec.id,
      title: sec.title,
      subtitle: sec.subtitle,
      slotLimit: sec.slotLimit,
      sortOrder: sec.sortOrder,
      isActive: sec.isActive,
    });
  };

  const handleSaveSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sectionForm) return;
    setSavingSection(true);
    try {
      const payload = {
        title: sectionForm.title.trim(),
        subtitle: sectionForm.subtitle.trim(),
        slotLimit: Math.max(1, Math.min(100, Math.round(Number(sectionForm.slotLimit) || 5))),
        sortOrder: Math.max(0, Math.round(Number(sectionForm.sortOrder) || 0)),
        isActive: sectionForm.isActive,
      };
      if (sectionForm.id) {
        await apiFetch(`/api/admin/deals/${sectionForm.id}`, { method: 'PUT', body: JSON.stringify(payload) }, token);
        notify('Deal section updated.');
      } else {
        await apiFetch('/api/admin/deals', { method: 'POST', body: JSON.stringify(payload) }, token);
        notify('Deal section created.');
      }
      setSectionForm(null);
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save deal section', true);
    } finally {
      setSavingSection(false);
    }
  };

  const toggleSectionActive = async (sec: DealSection) => {
    try {
      await apiFetch(
        `/api/admin/deals/${sec.id}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            title: sec.title,
            subtitle: sec.subtitle,
            slotLimit: sec.slotLimit,
            sortOrder: sec.sortOrder,
            isActive: !sec.isActive,
          }),
        },
        token,
      );
      notify(sec.isActive ? 'Deal section hidden from storefront.' : 'Deal section enabled on storefront.');
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update status', true);
    }
  };

  const handleDeleteSection = async (id: number) => {
    try {
      await apiFetch(`/api/admin/deals/${id}`, { method: 'DELETE' }, token);
      setConfirmDeleteSectionId(null);
      notify('Deal section deleted.');
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed', true);
    }
  };

  const handleAddItem = async (e: React.FormEvent, sec: DealSection) => {
    e.preventDefault();
    if (!itemProductId) {
      notify('Please select a product.', true);
      return;
    }
    if (sec.items.length >= sec.slotLimit) {
      notify(`Slot limit reached (${sec.slotLimit}/${sec.slotLimit}).`, true);
      return;
    }
    setAddingItem(true);
    try {
      const priceFils =
        itemDealPriceAed.trim() !== ''
          ? Math.max(0, Math.round((Number(itemDealPriceAed) || 0) * 100))
          : null;
      await apiFetch(
        `/api/admin/deals/${sec.id}/items`,
        {
          method: 'POST',
          body: JSON.stringify({
            productId: Number(itemProductId),
            dealPriceFils: priceFils,
            badgeText: itemBadgeText.trim(),
          }),
        },
        token,
      );
      setAddItemFor(null);
      setItemProductId('');
      setItemDealPriceAed('');
      setItemBadgeText('HOT DEAL');
      notify('Product added to deal section.');
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not add product', true);
    } finally {
      setAddingItem(false);
    }
  };

  const handleSaveItemEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    try {
      const priceFils =
        editingItem.dealPriceAed.trim() !== ''
          ? Math.max(0, Math.round((Number(editingItem.dealPriceAed) || 0) * 100))
          : null;
      await apiFetch(
        `/api/admin/deals/${editingItem.sectionId}/items/${editingItem.itemId}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            dealPriceFils: priceFils,
            badgeText: editingItem.badgeText.trim(),
          }),
        },
        token,
      );
      setEditingItem(null);
      notify('Deal offer updated.');
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', true);
    }
  };

  const handleRemoveItem = async (sectionId: number, itemId: number) => {
    try {
      await apiFetch(`/api/admin/deals/${sectionId}/items/${itemId}`, { method: 'DELETE' }, token);
      notify('Product removed from deal slot.');
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Remove failed', true);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Deals &amp; Custom Deal Sections</h2>
          <p className="text-sm text-slate-500">
            Create custom sections (2, 5, 10, 20, or 50 slots). Slot limits are strictly enforced on both Admin and backend.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewSection}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#008060] px-4 text-sm font-semibold text-white transition hover:bg-[#006e52]"
        >
          <Plus className="h-4 w-4" />
          New deal section
        </button>
      </div>

      {dealSections.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <Flame className="mx-auto h-8 w-8 text-amber-500" />
          <h3 className="mt-3 font-bold text-slate-900">No deal sections yet</h3>
          <p className="mt-1 text-sm text-slate-500">
            Create a 2-product, 5-product, 10-product, 20-product, or 50-product deal section to feature on your homepage.
          </p>
          <button
            type="button"
            onClick={openNewSection}
            className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-[#008060] px-4 text-sm font-semibold text-white"
          >
            <Plus className="h-4 w-4" /> Create first deal section
          </button>
        </div>
      )}

      <div className="space-y-5">
        {dealSections.map((sec) => {
          const pct = Math.min(100, Math.round((sec.items.length / sec.slotLimit) * 100));
          const availableProducts = products.filter(
            (p) => !sec.items.some((it) => it.productId === p.id),
          );
          return (
            <div key={sec.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              {/* Section Header */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-slate-50 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Flame className="h-4 w-4 text-[#E53935]" />
                    <h3 className="text-base font-bold text-slate-900">{sec.title}</h3>
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                        sec.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {sec.isActive ? 'Active' : 'Hidden'}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                        sec.isFull ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {sec.items.length} / {sec.slotLimit} slots {sec.isFull ? '• FULL' : 'used'}
                    </span>
                  </div>
                  {sec.subtitle && <p className="mt-1 text-xs text-slate-500">{sec.subtitle}</p>}
                  <div className="mt-2 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full transition-all ${sec.isFull ? 'bg-[#E53935]' : 'bg-[#008060]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={sec.isFull || availableProducts.length === 0}
                    onClick={() => {
                      setAddItemFor(addItemFor === sec.id ? null : sec.id);
                      setItemProductId(availableProducts[0] ? String(availableProducts[0].id) : '');
                      setItemDealPriceAed('');
                      setItemBadgeText('HOT DEAL');
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#008060] px-3 text-xs font-semibold text-white transition hover:bg-[#006e52] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {sec.isFull ? `Limit Reached (${sec.slotLimit}/${sec.slotLimit})` : 'Add product'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSectionActive(sec)}
                    className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {sec.isActive ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditSection(sec)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    title="Edit deal section"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  {confirmDeleteSectionId === sec.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDeleteSection(sec.id)}
                        className="h-9 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteSectionId(null)}
                        className="h-9 rounded-lg border border-slate-300 px-2 text-xs font-semibold"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSectionId(sec.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50"
                      title="Delete deal section"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Inline Add Product Form */}
              {addItemFor === sec.id && !sec.isFull && (
                <form
                  onSubmit={(e) => handleAddItem(e, sec)}
                  className="grid grid-cols-1 gap-3 border-b border-slate-200 bg-amber-50/60 p-4 sm:grid-cols-12 sm:items-end"
                >
                  <div className="sm:col-span-5">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Select product</label>
                    <select
                      required
                      value={itemProductId}
                      onChange={(e) => {
                        setItemProductId(e.target.value);
                        const p = products.find((prod) => String(prod.id) === e.target.value);
                        if (p && !itemDealPriceAed) {
                          setItemDealPriceAed(String(Math.round((p.effectivePriceFils * 0.85) / 100)));
                        }
                      }}
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                    >
                      {availableProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title} ({formatAEDFull(p.effectivePriceFils)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Deal Price (AED)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={itemDealPriceAed}
                      onChange={(e) => setItemDealPriceAed(e.target.value)}
                      placeholder="Auto"
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Deal Badge</label>
                    <input
                      value={itemBadgeText}
                      onChange={(e) => setItemBadgeText(e.target.value)}
                      placeholder="HOT DEAL / 20% OFF"
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                    />
                  </div>
                  <div className="flex gap-2 sm:col-span-2">
                    <button
                      type="submit"
                      disabled={addingItem}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-lg bg-[#008060] text-xs font-semibold text-white hover:bg-[#006e52] disabled:opacity-50"
                    >
                      {addingItem ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddItemFor(null)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </form>
              )}

              {/* Slot Items Grid */}
              <div className="p-4">
                {sec.items.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                    All {sec.slotLimit} slots are open. Click <strong>Add product</strong> above to fill them.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {sec.items.map((it: DealSectionItem) => (
                      <div key={it.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
                        <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-slate-100 p-1.5">
                          <span className="absolute -left-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded bg-slate-900 px-1 text-[10px] font-bold text-[#FFC107]">
                            #{it.slotIndex}
                          </span>
                          {it.productImage ? (
                            <img src={it.productImage} alt={it.productTitle} className="h-full w-full object-contain" referrerPolicy="no-referrer" />
                          ) : (
                            <span className="text-[10px] font-bold text-slate-400">IMG</span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold text-slate-900">{it.productTitle}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="tabular-nums font-bold text-[#E53935]">
                              {formatAEDFull(it.finalDealPriceFils)}
                            </span>
                            {it.savingsFils > 0 && (
                              <span className="tabular-nums text-slate-400 line-through">
                                {formatAEDFull(it.regularPriceFils)}
                              </span>
                            )}
                            {it.badgeText && (
                              <span className="rounded bg-[#E53935] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                                {it.badgeText}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingItem({
                                sectionId: sec.id,
                                itemId: it.id,
                                title: it.productTitle,
                                dealPriceAed: it.dealPriceFils !== null ? (it.dealPriceFils / 100).toFixed(2).replace(/\.00$/, '') : '',
                                badgeText: it.badgeText,
                              })
                            }
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title="Edit deal price"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(sec.id, it.id)}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            title="Remove from deal"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Create / Edit Deal Section Modal */}
      {sectionForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <form onSubmit={handleSaveSection} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {sectionForm.id ? 'Edit deal section' : 'Create deal section'}
              </h3>
              <button type="button" onClick={() => setSectionForm(null)} className="rounded-lg p-1 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Section title *</label>
                <input
                  required
                  value={sectionForm.title}
                  onChange={(e) => setSectionForm({ ...sectionForm, title: e.target.value })}
                  placeholder="e.g. Weekend 10-Product Mega Deals"
                  className="h-10 w-full rounded-lg border border-slate-300 px-3"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Subtitle</label>
                <input
                  value={sectionForm.subtitle}
                  onChange={(e) => setSectionForm({ ...sectionForm, subtitle: e.target.value })}
                  placeholder="Limited time • FREE Cash on Delivery"
                  className="h-10 w-full rounded-lg border border-slate-300 px-3"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Number of product slots (strict limit) *
                </label>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {SLOT_PRESETS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setSectionForm({ ...sectionForm, slotLimit: n })}
                      className={`rounded-md border px-2.5 py-1 text-xs font-bold transition ${
                        sectionForm.slotLimit === n
                          ? 'border-slate-900 bg-slate-900 text-[#FFC107]'
                          : 'border-slate-300 bg-white text-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {n} Slots
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  required
                  min={1}
                  max={100}
                  value={sectionForm.slotLimit}
                  onChange={(e) => setSectionForm({ ...sectionForm, slotLimit: Number(e.target.value) })}
                  className="h-10 w-full rounded-lg border border-slate-300 px-3"
                />
              </div>
              <div className="flex items-center justify-between gap-4">
                <div className="flex-1">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Display order</label>
                  <input
                    type="number"
                    min={0}
                    value={sectionForm.sortOrder}
                    onChange={(e) => setSectionForm({ ...sectionForm, sortOrder: Number(e.target.value) })}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3"
                  />
                </div>
                <label className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={sectionForm.isActive}
                    onChange={(e) => setSectionForm({ ...sectionForm, isActive: e.target.checked })}
                  />
                  Show on storefront
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSectionForm(null)}
                className="h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingSection}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#008060] px-5 text-sm font-semibold text-white hover:bg-[#006e52] disabled:opacity-50"
              >
                {savingSection && <Loader2 className="h-4 w-4 animate-spin" />}
                Save section
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Deal Item Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <form onSubmit={handleSaveItemEdit} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Edit Deal Offer</h3>
              <button type="button" onClick={() => setEditingItem(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs font-semibold text-slate-600">{editingItem.title}</p>
            <div className="space-y-3 text-sm">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Deal Price (AED)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={editingItem.dealPriceAed}
                  onChange={(e) => setEditingItem({ ...editingItem, dealPriceAed: e.target.value })}
                  placeholder="Leave blank for regular/sale price"
                  className="h-10 w-full rounded-lg border border-slate-300 px-3"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Badge Text</label>
                <input
                  value={editingItem.badgeText}
                  onChange={(e) => setEditingItem({ ...editingItem, badgeText: e.target.value })}
                  placeholder="HOT DEAL"
                  className="h-10 w-full rounded-lg border border-slate-300 px-3"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingItem(null)} className="h-9 rounded-lg border px-3 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" className="h-9 rounded-lg bg-[#008060] px-4 text-xs font-semibold text-white">
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
