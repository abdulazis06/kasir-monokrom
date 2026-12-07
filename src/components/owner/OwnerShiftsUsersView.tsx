"use client";

import React, { useEffect, useState } from "react";
import { KeyRound, Plus, Shield, UserCheck, UserX } from "lucide-react";
import { formatReceiptDateTime, formatRupiah } from "@/lib/format";
import { GlassDialog } from "@/components/ui/GlassDialog";

interface ShiftRow {
  id: number;
  user: { id: number; name: string; username: string };
  openingCash: number;
  closingCash: number | null;
  expectedCash: number;
  variance: number | null;
  cashSales: number;
  qrisSales: number;
  totalSales: number;
  orderCount: number;
  status: string;
  openedAt: string;
  closedAt: string | null;
}

interface UserRow {
  id: number;
  name: string;
  username: string;
  role: string;
  isActive: boolean;
  _count: { orders: number; shifts: number };
}

export function OwnerShiftsUsersView() {
  const [shifts, setShifts] = useState<ShiftRow[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [togglingUserId, setTogglingUserId] = useState<number | null>(null);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingUser, setSavingUser] = useState(false);
  const [userError, setUserError] = useState<string | null>(null);

  // Edit / Reset Password modal
  const [editTarget, setEditTarget] = useState<UserRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  async function loadAll() {
    setLoading(true);
    setPageError(null);
    try {
      const [shRes, usRes] = await Promise.all([
        fetch("/api/shifts"),
        fetch("/api/users"),
      ]);
      const [shData, usData] = await Promise.all([shRes.json(), usRes.json()]);

      if (!shRes.ok) {
        setPageError(shData.error || "Gagal memuat data shift.");
      } else {
        setShifts(shData.shifts || []);
      }

      if (!usRes.ok) {
        setPageError((prev) => prev || usData.error || "Gagal memuat data akun.");
      } else {
        setUsers(usData.users || []);
      }
    } catch {
      setPageError("Gagal terhubung ke server saat memuat shift dan akun.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function toggleUserActive(u: UserRow) {
    if (togglingUserId !== null) return;
    setPageError(null);
    setTogglingUserId(u.id);
    try {
      const res = await fetch(`/api/users/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPageError(data.error || "Gagal mengubah status akun.");
        return;
      }
      await loadAll();
    } catch {
      setPageError("Gagal terhubung ke server saat mengubah status akun.");
    } finally {
      setTogglingUserId(null);
    }
  }

  async function handleCreateCashier(e: React.FormEvent) {
    e.preventDefault();
    setUserError(null);
    setSavingUser(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          username: newUsername,
          password: newPassword,
          role: "CASHIER",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUserError(data.error || "Gagal menambah kasir");
        return;
      }
      setAddModalOpen(false);
      setNewName("");
      setNewUsername("");
      setNewPassword("");
      await loadAll();
    } catch {
      setUserError("Gagal terhubung ke server.");
    } finally {
      setSavingUser(false);
    }
  }

  function openEditModal(u: UserRow) {
    setEditTarget(u);
    setEditName(u.name);
    setEditPassword("");
    setEditError(null);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    setEditError(null);

    const trimmedName = editName.trim();
    if (!trimmedName) {
      setEditError("Nama pengguna wajib diisi.");
      return;
    }
    if (editPassword.length > 0 && editPassword.length < 6) {
      setEditError("Password baru minimal 6 karakter.");
      return;
    }

    setSavingEdit(true);
    try {
      const payload: { name: string; password?: string } = { name: trimmedName };
      if (editPassword.length > 0) {
        payload.password = editPassword;
      }

      const res = await fetch(`/api/users/${editTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditError(data.error || "Gagal memperbarui akun.");
        return;
      }
      setEditTarget(null);
      setEditPassword("");
      await loadAll();
    } catch {
      setEditError("Gagal terhubung ke server.");
    } finally {
      setSavingEdit(false);
    }
  }

  return (
    <div className="min-w-0 space-y-6">
      {pageError && (
        <div className="rounded-2xl border border-red-500/25 bg-red-500/12 px-4 py-2.5 text-xs font-medium text-red-200">
          {pageError}
        </div>
      )}

      <div className="space-y-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">
            Rekap shift &amp; audit kas
          </h1>
          <p className="text-xs text-white/65">
            Modal awal, penjualan Cash vs QRIS, dan selisih kas fisik tiap shift
          </p>
        </div>

        <div className="ethereal-card w-full rounded-[24px]">
          <div className="scrollbar-thin w-full overflow-x-auto overflow-y-hidden rounded-[24px]">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-white/[0.12] bg-white/[0.07] text-xs font-semibold text-white/65">
                <tr>
                  <th className="px-5 py-3.5">Kasir</th>
                  <th className="px-4 py-3.5">Waktu shift</th>
                  <th className="px-4 py-3.5 text-right">Modal awal</th>
                  <th className="px-4 py-3.5 text-right">Cash masuk</th>
                  <th className="px-4 py-3.5 text-right">QRIS masuk</th>
                  <th className="px-4 py-3.5 text-right">Ekspektasi laci</th>
                  <th className="px-4 py-3.5 text-right">Kas fisik</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.08]">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-white/55">
                      Memuat data shift
                    </td>
                  </tr>
                ) : shifts.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-white/55">
                      Belum ada data shift
                    </td>
                  </tr>
                ) : (
                  shifts.map((s) => (
                    <tr key={s.id} className="transition-colors hover:bg-white/[0.07]">
                      <td className="px-5 py-3 font-semibold text-white">
                        {s.user.name}
                        <div className="font-mono text-[11px] font-normal text-white/55 tabular-nums">
                          {s.orderCount} order
                        </div>
                      </td>
                      <td className="px-4 py-3 text-white/80">
                        <div>{formatReceiptDateTime(s.openedAt)}</div>
                        <div className="text-[11px] text-white/55">
                          {s.closedAt
                            ? `s/d ${formatReceiptDateTime(s.closedAt)}`
                            : "Sedang berlangsung"}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-white/80">
                        {formatRupiah(s.openingCash)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-amber-300">
                        +{formatRupiah(s.cashSales)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-sky-300">
                        {formatRupiah(s.qrisSales)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-white">
                        {formatRupiah(s.expectedCash)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-white/80">
                        {s.closingCash !== null ? formatRupiah(s.closingCash) : "—"}
                      </td>
                      <td className="px-5 py-3">
                        {s.status === "OPEN" ? (
                          <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-semibold text-[#1c1306]">
                            Aktif
                          </span>
                        ) : s.variance === 0 ? (
                          <span className="rounded-full bg-white/[0.10] px-2.5 py-0.5 font-mono text-[10px] font-medium text-white/80">
                            Tutup · Pas
                          </span>
                        ) : (
                          <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-red-300 tabular-nums">
                            Selisih {formatRupiah(s.variance ?? 0)}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Akun stakeholder
            </h2>
            <p className="text-xs text-white/65">Kelola akun Owner dan Kasir</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setUserError(null);
              setAddModalOpen(true);
            }}
            className="ethereal-hero-mint flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-transform active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            Tambah akun kasir
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {users.map((u) => (
            <div
              key={u.id}
              className="ethereal-card flex flex-wrap items-center justify-between gap-2.5 rounded-[20px] p-4"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#f59e0b] to-[#fde68a] font-mono text-xs font-semibold text-[#1c1306] shadow-sm">
                  {u.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-display text-sm font-semibold text-white">
                      {u.name}
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        u.role === "OWNER"
                          ? "bg-violet-500/15 text-violet-200"
                          : "bg-white/[0.08] text-white/80"
                      }`}
                    >
                      {u.role === "OWNER" && (
                        <Shield className="h-3 w-3" strokeWidth={1.6} />
                      )}
                      {u.role === "OWNER" ? "Owner" : "Kasir"}
                    </span>
                  </div>
                  <div className="truncate font-mono text-xs text-white/55 tabular-nums">
                    @{u.username} · {u._count.orders} transaksi
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openEditModal(u)}
                  title="Edit / Reset Password"
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-white/[0.16] bg-white/[0.09] px-2.5 text-[11px] font-medium text-white/85 transition-colors hover:bg-white/[0.16] hover:text-white"
                >
                  <KeyRound className="h-3 w-3" strokeWidth={1.6} />
                  Edit
                </button>
                {u.role !== "OWNER" && (
                  <button
                    type="button"
                    disabled={togglingUserId === u.id}
                    onClick={() => toggleUserActive(u)}
                    className={`flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                      u.isActive
                        ? "bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                        : "bg-red-500/15 text-red-300 hover:bg-red-500/25"
                    }`}
                  >
                    {u.isActive ? (
                      <>
                        <UserCheck className="h-3.5 w-3.5" strokeWidth={1.6} /> Aktif
                      </>
                    ) : (
                      <>
                        <UserX className="h-3.5 w-3.5" strokeWidth={1.6} /> Nonaktif
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <GlassDialog
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        maxWidthClass="max-w-md"
        title="Tambah akun kasir"
        subtitle="Kasir baru langsung dapat login ke terminal POS"
      >
        <form onSubmit={handleCreateCashier} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-white/80">
              Nama kasir
            </label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Raka"
              className="h-10 w-full rounded-xl border border-white/[0.16] bg-white/[0.10] px-3 text-sm text-white outline-none focus:border-amber-500 focus:bg-white/[0.14]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-white/80">
              Username
            </label>
            <input
              type="text"
              required
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="raka"
              className="h-10 w-full rounded-xl border border-white/[0.16] bg-white/[0.10] px-3 text-sm text-white outline-none focus:border-amber-500 focus:bg-white/[0.14]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-white/80">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="h-10 w-full rounded-xl border border-white/[0.16] bg-white/[0.10] px-3 text-sm text-white outline-none focus:border-amber-500 focus:bg-white/[0.14]"
            />
          </div>

          {userError && (
            <div className="rounded-xl bg-red-500/12 px-3 py-2 text-xs font-medium text-red-300">
              {userError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="h-9 rounded-full border border-white/[0.16] bg-white/[0.09] px-4 text-xs font-medium text-white/90 hover:bg-white/[0.16]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingUser}
              className="ethereal-hero-mint h-9 rounded-full px-5 text-xs font-semibold disabled:opacity-50"
            >
              {savingUser ? "Menyimpan..." : "Buat akun kasir"}
            </button>
          </div>
        </form>
      </GlassDialog>

      <GlassDialog
        open={Boolean(editTarget)}
        onClose={() => !savingEdit && setEditTarget(null)}
        maxWidthClass="max-w-md"
        title="Edit / Reset Password"
        subtitle={editTarget ? `Akun @${editTarget.username}` : ""}
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-white/80">
              Nama pengguna
            </label>
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Nama lengkap"
              className="h-10 w-full rounded-xl border border-white/[0.16] bg-white/[0.10] px-3 text-sm text-white outline-none focus:border-amber-500 focus:bg-white/[0.14]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-white/80">
              Password baru (opsional)
            </label>
            <input
              type="password"
              value={editPassword}
              onChange={(e) => setEditPassword(e.target.value)}
              placeholder="Kosongkan jika tidak diubah (min. 6 karakter)"
              className="h-10 w-full rounded-xl border border-white/[0.16] bg-white/[0.10] px-3 text-sm text-white placeholder-white/40 outline-none focus:border-amber-500 focus:bg-white/[0.14]"
            />
          </div>

          {editError && (
            <div className="rounded-xl bg-red-500/12 px-3 py-2 text-xs font-medium text-red-300">
              {editError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={savingEdit}
              onClick={() => setEditTarget(null)}
              className="h-9 rounded-full border border-white/[0.16] bg-white/[0.09] px-4 text-xs font-medium text-white/90 hover:bg-white/[0.16] disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="ethereal-hero-mint h-9 rounded-full px-5 text-xs font-semibold disabled:opacity-50"
            >
              {savingEdit ? "Menyimpan..." : "Simpan perubahan"}
            </button>
          </div>
        </form>
      </GlassDialog>
    </div>
  );
}
