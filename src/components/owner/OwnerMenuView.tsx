"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Check, Edit3, FolderCog, Plus, Search, Trash2, X } from "lucide-react";
import { CategoryDTO, MenuItemDTO } from "@/types/pos";
import { formatRupiah } from "@/lib/format";
import { GlassDialog } from "@/components/ui/GlassDialog";

interface VariantDraft {
  key: string;
  groupName: string;
  optionName: string;
  priceDelta: string;
  isPriceOverride: boolean;
}

export function OwnerMenuView() {
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<string>("all");

  // Menu add/edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItemDTO | null>(null);
  const [formCategoryId, setFormCategoryId] = useState<number>(1);
  const [formName, setFormName] = useState("");
  const [formPrice, setFormPrice] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formVariants, setFormVariants] = useState<VariantDraft[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Stock toggle & archive guard
  const [togglingIds, setTogglingIds] = useState<Record<number, boolean>>({});
  const [archiveTarget, setArchiveTarget] = useState<MenuItemDTO | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  // Category management modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatType, setNewCatType] = useState<"BEVERAGE" | "FOOD">("BEVERAGE");
  const [creatingCat, setCreatingCat] = useState(false);
  const [editingCatId, setEditingCatId] = useState<number | null>(null);
  const [editCatName, setEditCatName] = useState("");
  const [editCatType, setEditCatType] = useState<"BEVERAGE" | "FOOD">("BEVERAGE");
  const [busyCatId, setBusyCatId] = useState<number | null>(null);
  const [catError, setCatError] = useState<string | null>(null);

  async function loadMenu() {
    setLoading(true);
    setPageError(null);
    try {
      const res = await fetch("/api/menu");
      const data = await res.json();
      if (!res.ok) {
        setPageError(data.error || "Gagal memuat katalog menu.");
        return;
      }
      setCategories(data.categories || []);
      if (data.categories?.length > 0 && !editingItem) {
        setFormCategoryId((prev) =>
          data.categories.some((c: CategoryDTO) => c.id === prev)
            ? prev
            : data.categories[0].id
        );
      }
    } catch {
      setPageError("Gagal terhubung ke server saat memuat menu.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMenu();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const out: { item: MenuItemDTO; categoryName: string; type: string }[] = [];
    for (const c of categories) {
      if (catFilter !== "all" && c.slug !== catFilter) continue;
      for (const it of c.items) {
        if (q && !it.name.toLowerCase().includes(q) && !c.name.toLowerCase().includes(q)) {
          continue;
        }
        out.push({ item: it, categoryName: c.name, type: c.type });
      }
    }
    return out;
  }, [categories, search, catFilter]);

  async function toggleAvailable(item: MenuItemDTO) {
    if (togglingIds[item.id]) return;
    setPageError(null);
    setTogglingIds((prev) => ({ ...prev, [item.id]: true }));
    try {
      const res = await fetch(`/api/menu/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAvailable: !item.isAvailable }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPageError(data.error || "Gagal mengubah status stok.");
        return;
      }
      setCategories((prev) =>
        prev.map((c) => ({
          ...c,
          items: c.items.map((it) =>
            it.id === item.id ? { ...it, isAvailable: !item.isAvailable } : it
          ),
        }))
      );
    } catch {
      setPageError("Gagal terhubung ke server saat mengubah stok.");
    } finally {
      setTogglingIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  }

  function openAddModal() {
    setEditingItem(null);
    setFormCategoryId(categories[0]?.id ?? 1);
    setFormName("");
    setFormPrice("");
    setFormDesc("");
    setFormVariants([]);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(item: MenuItemDTO) {
    setEditingItem(item);
    setFormCategoryId(item.categoryId);
    setFormName(item.name);
    setFormPrice(String(item.basePrice));
    setFormDesc(item.description ?? "");
    setFormVariants(
      (item.variants || []).map((v, idx) => ({
        key: `${v.id}-${idx}`,
        groupName: v.groupName,
        optionName: v.optionName,
        priceDelta: String(v.priceDelta),
        isPriceOverride: v.isPriceOverride,
      }))
    );
    setFormError(null);
    setModalOpen(true);
  }

  function addVariantRow() {
    setFormVariants((prev) => [
      ...prev,
      {
        key: `new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        groupName: "",
        optionName: "",
        priceDelta: "0",
        isPriceOverride: false,
      },
    ]);
  }

  function updateVariantRow(key: string, patch: Partial<VariantDraft>) {
    setFormVariants((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row))
    );
  }

  function removeVariantRow(key: string) {
    setFormVariants((prev) => prev.filter((row) => row.key !== key));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const parsedBasePrice = Number(formPrice.replace(/[^\d]/g, ""));
    if (!Number.isFinite(parsedBasePrice) || parsedBasePrice <= 0) {
      setFormError("Harga dasar menu harus lebih dari Rp 0.");
      return;
    }

    const preparedVariants: {
      groupName: string;
      optionName: string;
      priceDelta: number;
      isPriceOverride: boolean;
    }[] = [];

    for (const v of formVariants) {
      const groupName = v.groupName.trim();
      const optionName = v.optionName.trim();
      const priceDelta = Number(v.priceDelta.trim() === "" ? "0" : v.priceDelta);
      if (!groupName || !optionName) {
        setFormError("Semua baris varian wajib memiliki nama grup dan opsi.");
        return;
      }
      if (!Number.isFinite(priceDelta)) {
        setFormError(`Nominal harga untuk varian "${optionName}" tidak valid.`);
        return;
      }
      if (v.isPriceOverride && Math.round(priceDelta) <= 0) {
        setFormError(`Harga override untuk varian "${optionName}" harus lebih dari 0.`);
        return;
      }
      preparedVariants.push({
        groupName,
        optionName,
        priceDelta: Math.round(priceDelta),
        isPriceOverride: v.isPriceOverride,
      });
    }

    setSaving(true);
    try {
      const payload = {
        categoryId: formCategoryId,
        name: formName.trim(),
        basePrice: Math.round(parsedBasePrice),
        description: formDesc.trim() || null,
        variants: preparedVariants,
      };

      const res = editingItem
        ? await fetch(`/api/menu/${editingItem.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch("/api/menu", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Gagal menyimpan menu.");
        return;
      }

      setModalOpen(false);
      await loadMenu();
    } catch {
      setFormError("Gagal terhubung ke server saat menyimpan menu.");
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmArchive() {
    if (!archiveTarget || archiving) return;
    setArchiving(true);
    setArchiveError(null);
    try {
      const res = await fetch(`/api/menu/${archiveTarget.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setArchiveError(data.error || "Gagal menghapus menu.");
        return;
      }
      setArchiveTarget(null);
      await loadMenu();
    } catch {
      setArchiveError("Gagal terhubung ke server saat menghapus menu.");
    } finally {
      setArchiving(false);
    }
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCatName.trim() || creatingCat) return;
    setCatError(null);
    setCreatingCat(true);
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newCatName.trim(), type: newCatType }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCatError(data.error || "Gagal menambah kategori.");
        return;
      }
      setNewCatName("");
      await loadMenu();
    } catch {
      setCatError("Gagal terhubung ke server saat menambah kategori.");
    } finally {
      setCreatingCat(false);
    }
  }

  async function handleSaveCategory(catId: number) {
    if (!editCatName.trim() || busyCatId !== null) return;
    setCatError(null);
    setBusyCatId(catId);
    try {
      const res = await fetch(`/api/categories/${catId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editCatName.trim(), type: editCatType }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCatError(data.error || "Gagal memperbarui kategori.");
        return;
      }
      setEditingCatId(null);
      await loadMenu();
    } catch {
      setCatError("Gagal terhubung ke server saat memperbarui kategori.");
    } finally {
      setBusyCatId(null);
    }
  }

  async function handleDeleteCategory(cat: CategoryDTO) {
    if (busyCatId !== null) return;
    setCatError(null);
    setBusyCatId(cat.id);
    try {
      const res = await fetch(`/api/categories/${cat.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setCatError(data.error || "Gagal menghapus kategori.");
        return;
      }
      if (catFilter === cat.slug) {
        setCatFilter("all");
      }
      await loadMenu();
    } catch {
      setCatError("Gagal terhubung ke server saat menghapus kategori.");
    } finally {
      setBusyCatId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">
            Manajemen menu &amp; stok
          </h1>
          <p className="text-xs text-white/65">
            Ubah harga, varian, kategori, atau tandai stok habis
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-white/55"
              strokeWidth={1.6}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari menu"
              className="floating-glass h-9 rounded-full pl-9 pr-4 text-xs font-medium text-white placeholder-white/45 outline-none focus:ring-2 focus:ring-amber-500/40"
            />
          </div>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="floating-glass h-9 rounded-full px-3.5 text-xs font-medium leading-[34px] text-white/90 outline-none focus:ring-2 focus:ring-amber-500/40"
          >
            <option value="all" className="bg-[#161922] text-white">
              Semua kategori ({categories.length})
            </option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug} className="bg-[#161922] text-white">
                {c.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setCatError(null);
              setEditingCatId(null);
              setCatModalOpen(true);
            }}
            className="floating-glass flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium text-white/90 transition-colors hover:text-white active:scale-[0.97]"
          >
            <FolderCog className="h-3.5 w-3.5" strokeWidth={1.6} />
            Kelola kategori
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="ethereal-hero-mint flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-transform active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            Tambah menu
          </button>
        </div>
      </div>

      {pageError && (
        <div className="rounded-2xl border border-red-500/25 bg-red-500/12 px-4 py-2.5 text-xs font-medium text-red-200">
          {pageError}
        </div>
      )}

      <div className="ethereal-card rounded-[24px]">
        <div className="scrollbar-thin overflow-x-auto overflow-y-hidden rounded-[24px]">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="border-b border-white/[0.12] bg-white/[0.07] text-xs font-semibold text-white/65">
              <tr>
                <th className="px-5 py-3.5">Nama menu</th>
                <th className="px-4 py-3.5">Kategori</th>
                <th className="px-4 py-3.5">Divisi</th>
                <th className="px-4 py-3.5 text-right">Harga dasar</th>
                <th className="px-4 py-3.5">Status stok</th>
                <th className="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.08]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-white/55">
                    Memuat katalog menu
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-white/55">
                    Tidak ada menu ditemukan
                  </td>
                </tr>
              ) : (
                rows.map(({ item, categoryName, type }) => {
                  const isToggling = Boolean(togglingIds[item.id]);
                  return (
                    <tr key={item.id} className="transition-colors hover:bg-white/[0.07]">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2 font-semibold text-white">
                          <span>{item.name}</span>
                          {item.variants.length > 0 && (
                            <span className="rounded-full bg-white/[0.10] px-2 py-0.5 font-mono text-[10px] font-normal text-white/70">
                              {item.variants.length} varian
                            </span>
                          )}
                        </div>
                        {item.description && (
                          <div className="text-[11px] text-white/55">
                            {item.description}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-white/80">{categoryName}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            type === "BEVERAGE"
                              ? "bg-sky-500/15 text-sky-200"
                              : "bg-amber-500/20 text-amber-200"
                          }`}
                        >
                          {type === "BEVERAGE" ? "Minuman" : "Makanan"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-white">
                        {formatRupiah(item.basePrice)}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={() => toggleAvailable(item)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                            item.isAvailable
                              ? "bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                              : "bg-red-500/15 text-red-300 hover:bg-red-500/25"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              item.isAvailable ? "bg-emerald-600" : "bg-red-600"
                            }`}
                          />
                          {isToggling
                            ? "Menyimpan..."
                            : item.isAvailable
                            ? "Tersedia"
                            : "Habis"}
                        </button>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="rounded-full border border-white/[0.16] bg-white/[0.10] p-1.5 text-white/80 transition-colors hover:bg-white/[0.16] hover:text-white"
                            title="Edit menu"
                          >
                            <Edit3 className="h-3.5 w-3.5" strokeWidth={1.6} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setArchiveError(null);
                              setArchiveTarget(item);
                            }}
                            className="rounded-full bg-red-500/12 p-1.5 text-red-300 transition-colors hover:bg-red-500/20"
                            title="Hapus menu"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Menu + Variants Modal */}
      <GlassDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-xl"
        title={editingItem ? "Edit menu" : "Tambah menu baru"}
        subtitle="Perubahan harga dan varian langsung tampil di kasir"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-white/80">
                Kategori
              </label>
              <select
                value={formCategoryId}
                onChange={(e) => setFormCategoryId(Number(e.target.value))}
                className="h-10 w-full rounded-xl border border-white/[0.16] bg-white/[0.10] px-3 text-sm text-white outline-none focus:border-amber-500 focus:bg-white/[0.14]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id} className="bg-[#161922] text-white">
                    {c.name} ({c.type === "BEVERAGE" ? "Minuman" : "Makanan"})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-white/80">
                Harga dasar (Rp)
              </label>
              <input
                type="number"
                required
                min={500}
                step={500}
                value={formPrice}
                onChange={(e) => setFormPrice(e.target.value)}
                placeholder="22000"
                className="h-10 w-full rounded-xl border border-white/[0.16] bg-white/[0.10] px-3 font-mono text-sm text-white placeholder-white/45 outline-none focus:border-amber-500 focus:bg-white/[0.14]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-white/80">
                Nama menu
              </label>
              <input
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Matcha Oat Latte"
                className="h-10 w-full rounded-xl border border-white/[0.16] bg-white/[0.10] px-3 text-sm text-white placeholder-white/45 outline-none focus:border-amber-500 focus:bg-white/[0.14]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-white/80">
                Deskripsi singkat
              </label>
              <input
                type="text"
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
                placeholder="Espresso, oat milk dan matcha"
                className="h-10 w-full rounded-xl border border-white/[0.16] bg-white/[0.10] px-3 text-sm text-white placeholder-white/45 outline-none focus:border-amber-500 focus:bg-white/[0.14]"
              />
            </div>
          </div>

          <div className="space-y-2.5 rounded-2xl border border-white/[0.12] bg-white/[0.04] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-white">
                  Varian &amp; add-on ({formVariants.length})
                </div>
                <div className="text-[11px] text-white/55">
                  Contoh grup: Suhu, Rasa, Paket, atau Add-on
                </div>
              </div>
              <button
                type="button"
                onClick={addVariantRow}
                className="inline-flex h-7 items-center gap-1 rounded-full border border-white/[0.16] bg-white/[0.10] px-2.5 text-[11px] font-medium text-white hover:bg-white/[0.18]"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.7} />
                Tambah varian
              </button>
            </div>

            {formVariants.length === 0 ? (
              <div className="py-2 text-center text-[11px] text-white/45">
                Belum ada varian. Klik &ldquo;Tambah varian&rdquo; jika menu memiliki opsi.
              </div>
            ) : (
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {formVariants.map((v) => (
                  <div
                    key={v.key}
                    className="grid grid-cols-1 gap-2 rounded-xl border border-white/[0.10] bg-white/[0.05] p-2.5 sm:grid-cols-[1fr_1fr_100px_auto_auto] sm:items-center"
                  >
                    <input
                      type="text"
                      value={v.groupName}
                      onChange={(e) =>
                        updateVariantRow(v.key, { groupName: e.target.value })
                      }
                      placeholder="Grup (mis. Suhu)"
                      className="h-8 w-full min-w-0 rounded-lg border border-white/[0.14] bg-white/[0.08] px-2.5 text-xs text-white placeholder-white/40 outline-none focus:border-amber-500"
                    />
                    <input
                      type="text"
                      value={v.optionName}
                      onChange={(e) =>
                        updateVariantRow(v.key, { optionName: e.target.value })
                      }
                      placeholder="Opsi (mis. Ice)"
                      className="h-8 w-full min-w-0 rounded-lg border border-white/[0.14] bg-white/[0.08] px-2.5 text-xs text-white placeholder-white/40 outline-none focus:border-amber-500"
                    />
                    <input
                      type="number"
                      step={500}
                      value={v.priceDelta}
                      onChange={(e) =>
                        updateVariantRow(v.key, { priceDelta: e.target.value })
                      }
                      placeholder="0"
                      title="Selisih harga atau harga override"
                      className="h-8 w-full min-w-0 rounded-lg border border-white/[0.14] bg-white/[0.08] px-2.5 font-mono text-xs text-white placeholder-white/40 outline-none focus:border-amber-500"
                    />
                    <label className="flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap text-[11px] text-white/80">
                      <input
                        type="checkbox"
                        checked={v.isPriceOverride}
                        onChange={(e) =>
                          updateVariantRow(v.key, { isPriceOverride: e.target.checked })
                        }
                        className="h-3.5 w-3.5 accent-amber-400"
                      />
                      Override
                    </label>
                    <button
                      type="button"
                      onClick={() => removeVariantRow(v.key)}
                      className="flex h-7 w-7 items-center justify-center justify-self-end rounded-full bg-red-500/15 text-red-300 hover:bg-red-500/25"
                      title="Hapus baris varian"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.6} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {formError && (
            <div className="rounded-xl bg-red-500/12 px-3 py-2 text-xs font-medium text-red-300">
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="h-9 rounded-full border border-white/[0.16] bg-white/[0.09] px-4 text-xs font-medium text-white/90 hover:bg-white/[0.16]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="ethereal-hero-mint h-9 rounded-full px-5 text-xs font-semibold active:scale-[0.98] disabled:opacity-50"
            >
              {saving ? "Menyimpan..." : "Simpan menu"}
            </button>
          </div>
        </form>
      </GlassDialog>

      {/* Archive Confirmation Modal */}
      <GlassDialog
        open={Boolean(archiveTarget)}
        onClose={() => !archiving && setArchiveTarget(null)}
        maxWidthClass="max-w-sm"
        title="Hapus menu dari kasir?"
        subtitle={
          archiveTarget
            ? `Menu "${archiveTarget.name}" akan diarsipkan dan disembunyikan dari POS.`
            : ""
        }
      >
        <div className="space-y-4">
          {archiveError && (
            <div className="rounded-xl bg-red-500/12 px-3 py-2 text-xs font-medium text-red-300">
              {archiveError}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={archiving}
              onClick={() => setArchiveTarget(null)}
              className="h-9 rounded-full border border-white/[0.16] bg-white/[0.09] px-4 text-xs font-medium text-white/90 hover:bg-white/[0.16] disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={archiving}
              onClick={handleConfirmArchive}
              className="h-9 rounded-full bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700 active:scale-[0.98] disabled:opacity-50"
            >
              {archiving ? "Menghapus..." : "Ya, hapus menu"}
            </button>
          </div>
        </div>
      </GlassDialog>

      {/* Category Management Modal */}
      <GlassDialog
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        maxWidthClass="max-w-lg"
        title="Kelola kategori menu"
        subtitle="Tambah, ubah nama/divisi, atau hapus kategori kosong"
      >
        <div className="space-y-4">
          <form
            onSubmit={handleCreateCategory}
            className="flex flex-col gap-2 rounded-2xl border border-white/[0.12] bg-white/[0.05] p-3 sm:flex-row sm:items-center"
          >
            <input
              type="text"
              required
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Nama kategori baru"
              className="h-9 flex-1 rounded-xl border border-white/[0.16] bg-white/[0.10] px-3 text-xs text-white placeholder-white/45 outline-none focus:border-amber-500"
            />
            <select
              value={newCatType}
              onChange={(e) =>
                setNewCatType(e.target.value === "FOOD" ? "FOOD" : "BEVERAGE")
              }
              className="h-9 rounded-xl border border-white/[0.16] bg-white/[0.10] px-2.5 text-xs text-white outline-none"
            >
              <option value="BEVERAGE" className="bg-[#161922] text-white">
                Minuman
              </option>
              <option value="FOOD" className="bg-[#161922] text-white">
                Makanan
              </option>
            </select>
            <button
              type="submit"
              disabled={creatingCat || !newCatName.trim()}
              className="ethereal-hero-mint h-9 shrink-0 rounded-full px-4 text-xs font-semibold disabled:opacity-50"
            >
              {creatingCat ? "Menambah..." : "Tambah"}
            </button>
          </form>

          {catError && (
            <div className="rounded-xl bg-red-500/12 px-3 py-2 text-xs font-medium text-red-300">
              {catError}
            </div>
          )}

          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {categories.map((cat) => {
              const isEditing = editingCatId === cat.id;
              const isBusy = busyCatId === cat.id;
              return (
                <div
                  key={cat.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.10] bg-white/[0.05] px-3 py-2.5"
                >
                  {isEditing ? (
                    <div className="flex flex-1 flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={editCatName}
                        onChange={(e) => setEditCatName(e.target.value)}
                        className="h-8 min-w-[140px] flex-1 rounded-lg border border-white/[0.16] bg-white/[0.10] px-2.5 text-xs text-white outline-none focus:border-amber-500"
                      />
                      <select
                        value={editCatType}
                        onChange={(e) =>
                          setEditCatType(e.target.value === "FOOD" ? "FOOD" : "BEVERAGE")
                        }
                        className="h-8 rounded-lg border border-white/[0.16] bg-white/[0.10] px-2 text-xs text-white outline-none"
                      >
                        <option value="BEVERAGE" className="bg-[#161922] text-white">
                          Minuman
                        </option>
                        <option value="FOOD" className="bg-[#161922] text-white">
                          Makanan
                        </option>
                      </select>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSaveCategory(cat.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-50"
                        title="Simpan"
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={1.8} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCatId(null)}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.10] text-white/75 hover:bg-white/[0.18]"
                        title="Batal"
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={1.6} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-xs font-semibold text-white">
                            {cat.name}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              cat.type === "BEVERAGE"
                                ? "bg-sky-500/15 text-sky-200"
                                : "bg-amber-500/20 text-amber-200"
                            }`}
                          >
                            {cat.type === "BEVERAGE" ? "Minuman" : "Makanan"}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-white/50">
                          {cat.items.length} menu aktif
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setCatError(null);
                            setEditingCatId(cat.id);
                            setEditCatName(cat.name);
                            setEditCatType(cat.type);
                          }}
                          className="rounded-full border border-white/[0.16] bg-white/[0.10] p-1.5 text-white/80 hover:bg-white/[0.16] hover:text-white"
                          title="Edit kategori"
                        >
                          <Edit3 className="h-3.5 w-3.5" strokeWidth={1.6} />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDeleteCategory(cat)}
                          className="rounded-full bg-red-500/12 p-1.5 text-red-300 hover:bg-red-500/20 disabled:opacity-50"
                          title={
                            cat.items.length > 0
                              ? "Kategori masih memiliki menu aktif"
                              : "Hapus kategori"
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </GlassDialog>
    </div>
  );
}
