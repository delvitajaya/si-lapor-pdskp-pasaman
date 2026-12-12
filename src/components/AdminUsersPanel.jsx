import { useEffect, useState } from "react";
import { UserPlus, Users, Loader2, CheckCircle2, MapPin, UserCog, Save, Pencil, Ban, RotateCcw, Trash2, X, Building2 } from "lucide-react";
import { toast } from "sonner";
import { createProvisionClient, supabase } from "../lib/supabase";
import { KECAMATAN_PASAMAN } from "../lib/formSchemas";
import KopSuratEditorCard from "./KopSuratEditorCard";

export default function AdminUsersPanel({ currentProfile, profiles, onReload }) {
  const [subTab, setSubTab] = useState("daftar"); // "daftar" | "tambah" | "kop"
  const [myNama, setMyNama] = useState(currentProfile?.nama_lengkap || "");
  const [myNip, setMyNip] = useState(currentProfile?.nip || "");
  const [myJabatan, setMyJabatan] = useState(currentProfile?.jabatan || "Kabid PDSPKP");
  const [updatingSelf, setUpdatingSelf] = useState(false);

  useEffect(() => {
    if (currentProfile) {
      setMyNama(currentProfile.nama_lengkap || "");
      setMyNip(currentProfile.nip || "");
      setMyJabatan(currentProfile.jabatan || "Kabid PDSPKP");
    }
  }, [currentProfile]);

  const [nama, setNama] = useState("");
  const [nip, setNip] = useState("");
  const [jabatan, setJabatan] = useState("Penyuluh Perikanan");
  const [role, setRole] = useState("penyuluh");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [kecamatan, setKecamatan] = useState(["LUBUK SIKAPING"]);
  const [koordinatorId, setKoordinatorId] = useState("");
  const [saving, setSaving] = useState(false);

  const [editUser, setEditUser] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const isSuperAdmin = currentProfile?.role === "superadmin";
  const koordinators = profiles.filter((p) => p.role === "koordinator" && p.aktif !== false);
  const visibleProfiles = profiles.filter((p) => isSuperAdmin || p.role !== "superadmin");

  const handleUpdateSelf = async (e) => {
    e.preventDefault();
    if (!myNama.trim()) return toast.error("Nama lengkap pejabat wajib diisi");
    setUpdatingSelf(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ nama_lengkap: myNama.trim(), nip: myNip.trim(), jabatan: myJabatan || "Kabid PDSPKP" })
        .eq("id", currentProfile.id);
      if (error) throw error;
      toast.success(`Profil diperbarui sebagai ${myJabatan}!`);
      onReload();
    } catch (err) {
      toast.error("Gagal memperbarui profil: " + err.message);
    } finally {
      setUpdatingSelf(false);
    }
  };
  const toggleKecamatan = (kec) => {
    setKecamatan((prev) => (prev.includes(kec) ? prev.filter((x) => x !== kec) : [...prev, kec]));
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (!kecamatan.length) return toast.error("Pilih minimal 1 kecamatan binaan");
    if (role === "superadmin" && !isSuperAdmin) return toast.error("Akses ditolak!");
    setSaving(true);
    try {
      const tempClient = createProvisionClient();
      const { data: authData, error: authErr } = await tempClient.auth.signUp({ email: email.trim(), password });
      if (authErr) throw authErr;
      if (!authData?.user?.id) throw new Error("Gagal membuat user auth");

      const needsKoordinator = ["penyuluh", "penyuluh_staf"].includes(role);
      const { error: profErr } = await supabase.from("profiles").insert({
        id: authData.user.id,
        email: email.trim(),
        nama_lengkap: nama.trim(),
        nip: nip.trim(),
        jabatan: jabatan.trim(),
        role,
        kecamatan_binaan: kecamatan,
        koordinator_id: needsKoordinator && koordinatorId ? koordinatorId : null,
        aktif: true,
      });
      if (profErr) throw profErr;

      toast.success(`Akun ${role.replace("_", " ").toUpperCase()} atas nama ${nama} berhasil dibuat!`);
      setNama("");
      setNip("");
      setEmail("");
      setPassword("");
      setSubTab("daftar");
      onReload();
    } catch (err) {
      toast.error("Gagal membuat akun: " + (err.message || "Error"));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEditUser = async (e) => {
    e.preventDefault();
    if (!editUser?.nama_lengkap?.trim()) return toast.error("Nama wajib diisi");
    if (!editUser?.kecamatan_binaan?.length) return toast.error("Pilih minimal 1 kecamatan");
    if (editUser.role === "superadmin" && !isSuperAdmin) return toast.error("Akses ditolak!");
    setSavingEdit(true);
    try {
      const needsKoordinator = ["penyuluh", "penyuluh_staf"].includes(editUser.role);
      const { error } = await supabase
        .from("profiles")
        .update({
          nama_lengkap: editUser.nama_lengkap.trim(),
          nip: (editUser.nip || "").trim(),
          jabatan: (editUser.jabatan || "").trim(),
          role: editUser.role,
          koordinator_id: needsKoordinator && editUser.koordinator_id ? editUser.koordinator_id : null,
          kecamatan_binaan: editUser.kecamatan_binaan,
        })
        .eq("id", editUser.id);
      if (error) throw error;
      toast.success(`Data akun ${editUser.nama_lengkap} berhasil diperbarui!`);
      setEditUser(null);
      onReload();
    } catch (err) {
      toast.error("Gagal menyimpan perubahan: " + err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleAktif = async (target) => {
    const nextAktif = target.aktif === false;
    const { error } = await supabase.from("profiles").update({ aktif: nextAktif }).eq("id", target.id);
    if (error) return toast.error("Gagal mengubah status akun: " + error.message);
    toast.success(nextAktif ? `Akun ${target.nama_lengkap} diaktifkan kembali!` : `Akun ${target.nama_lengkap} dinonaktifkan.`);
    onReload();
  };

  const handleDeleteUser = async (target) => {
    if (!window.confirm(`Yakin ingin menghapus permanen profil "${target.nama_lengkap}"? (Jika sudah pernah membuat laporan, gunakan tombol Nonaktifkan agar arsip laporan tidak rusak).`)) return;
    const { error } = await supabase.from("profiles").delete().eq("id", target.id);
    if (error) return toast.error("Gagal menghapus (akun ini sudah memiliki riwayat laporan, silakan klik Nonaktifkan saja).");
    toast.success(`Profil ${target.nama_lengkap} berhasil dihapus.`);
    onReload();
  };
  return (
    <div className="space-y-5">
      {/* 3 SUB-TAB BESAR AGAR FOKUS PADA SATU TUGAS */}
      <div className="grid gap-2.5 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setSubTab("daftar")}
          className={`flex items-center justify-center gap-2 rounded-2xl border p-3.5 text-[13px] font-extrabold transition-all ${
            subTab === "daftar"
              ? "border-[#0369A1] bg-[#0369A1] text-white shadow-sm"
              : "border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50/50"
          }`}
        >
          <Users className="h-4 w-4" /> 1. Daftar Pengguna ({visibleProfiles.length})
        </button>

        <button
          type="button"
          onClick={() => setSubTab("tambah")}
          className={`flex items-center justify-center gap-2 rounded-2xl border p-3.5 text-[13px] font-extrabold transition-all ${
            subTab === "tambah"
              ? "border-[#0369A1] bg-[#0369A1] text-white shadow-sm"
              : "border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50/50"
          }`}
        >
          <UserPlus className="h-4 w-4" /> 2. Tambah Akun Baru
        </button>

        <button
          type="button"
          onClick={() => setSubTab("kop")}
          className={`flex items-center justify-center gap-2 rounded-2xl border p-3.5 text-[13px] font-extrabold transition-all ${
            subTab === "kop"
              ? "border-[#0369A1] bg-[#0369A1] text-white shadow-sm"
              : "border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50/50"
          }`}
        >
          <Building2 className="h-4 w-4" /> 3. Pengaturan Kop &amp; Pejabat SKP
        </button>
      </div>

      {/* SUB-TAB 1: DAFTAR PENGGUNA */}
      {subTab === "daftar" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 border-b pb-3">
            <Users className="h-5 w-5 text-[#0369A1]" />
            <h3 className="text-base font-extrabold text-slate-900">
              Daftar Pejabat, Staf &amp; Penyuluh Terdaftar ({visibleProfiles.length})
            </h3>
          </div>

          <div className="mt-3 divide-y">
            {visibleProfiles.map((p) => {
              const koor = profiles.find((x) => x.id === p.koordinator_id);
              const isNonaktif = p.aktif === false;
              const isSelf = p.id === currentProfile?.id;
              const canTtd = ["kabid", "superadmin"].includes(p.role);
              const roleLabel =
                p.role === "koordinator"
                  ? "Koordinator"
                  : p.role === "staf_bidang"
                  ? "Staf Bidang"
                  : p.role === "penyuluh_staf"
                  ? "Penyuluh & Staf"
                  : "Penyuluh";

              return (
                <div key={p.id} className={`flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs ${isNonaktif ? "opacity-60" : ""}`}>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-extrabold text-slate-900">{p.nama_lengkap}</p>
                      {isNonaktif && (
                        <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-800">
                          NONAKTIF / MENUNGGU AKTIVASI
                        </span>
                      )}
                    </div>
                    <p className="text-slate-500">
                      NIP. {p.nip || "-"} · <span className="font-bold uppercase text-[#0369A1]">{p.role.replace("_", " ")}</span> ({p.jabatan || "-"})
                      {koor ? ` · Koordinator: ${koor.nama_lengkap}` : ""}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-600">
                      <MapPin className="h-3 w-3 text-slate-400" /> {(p.kecamatan_binaan || []).join(", ")}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {!canTtd ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-1 font-bold text-[#0369A1]">
                        <CheckCircle2 className="h-3.5 w-3.5" /> {roleLabel}
                      </span>
                    ) : p.ttd_url ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 font-bold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" /> TTD Aktif
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-100 px-2.5 py-1 font-bold text-amber-800">Belum Set TTD</span>
                    )}

                    <button
                      type="button"
                      onClick={() => setEditUser({ ...p, kecamatan_binaan: p.kecamatan_binaan || [] })}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 font-extrabold text-slate-700 hover:bg-slate-100"
                    >
                      <Pencil className="h-3.5 w-3.5 text-[#0284C7]" /> Edit
                    </button>

                    {!isSelf && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleToggleAktif(p)}
                          className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 font-extrabold ${
                            isNonaktif
                              ? "border-sky-300 bg-sky-50 text-[#0369A1] hover:bg-sky-100"
                              : "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                          }`}
                        >
                          {isNonaktif ? <><RotateCcw className="h-3.5 w-3.5" /> Aktifkan</> : <><Ban className="h-3.5 w-3.5" /> Nonaktifkan</>}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteUser(p)}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-extrabold text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Hapus
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {/* SUB-TAB 2: TAMBAH AKUN BARU */}
      {subTab === "tambah" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 border-b pb-3">
            <UserPlus className="h-5 w-5 text-[#0369A1]" />
            <h2 className="text-base font-extrabold text-slate-900">
              Tambah Akun Koordinator / Penyuluh / Staf Bidang / Admin
            </h2>
          </div>

          <form onSubmit={handleCreateUser} className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-[13px] font-medium text-[#475569]">Nama Lengkap &amp; Gelar</label>
              <input required placeholder="Contoh: Budi Santoso, S.Pi" value={nama} onChange={(e) => setNama(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm" />
            </div>
            <div>
              <label className="text-[13px] font-medium text-[#475569]">NIP</label>
              <input placeholder="198501012010011001" value={nip} onChange={(e) => setNip(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 tabular-nums text-sm" />
            </div>
            <div>
              <label className="text-[13px] font-medium text-[#475569]">Peran / Tingkatan Validasi</label>
              <select
                value={role}
                onChange={(e) => {
                  const r = e.target.value;
                  setRole(r);
                  if (r === "koordinator") setJabatan("Koordinator Penyuluh Perikanan");
                  else if (r === "kabid") setJabatan("Kabid PDSPKP");
                  else if (r === "staf_bidang") setJabatan("Staf Bidang PDSPKP");
                  else if (r === "penyuluh_staf") setJabatan("Penyuluh & Staf Bidang PDSPKP");
                  else if (r === "superadmin") setJabatan("Super Admin BIDANG PDSPKP");
                  else setJabatan("Penyuluh Perikanan");
                }}
                className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold"
              >
                <option value="penyuluh">1. Penyuluh Perikanan (Input Laporan)</option>
                <option value="koordinator">2. Koordinator Penyuluh (Verifikasi Tahap 1)</option>
                <option value="kabid">3. Kepala Bidang / Admin (Validasi Final SKP)</option>
                <option value="staf_bidang">4. Staf Bidang PDSPKP (Lihat &amp; Unduh Semua Laporan SKP)</option>
                <option value="penyuluh_staf">5. Penyuluh &amp; Staf Bidang (Input Laporan + Unduh Semua SKP)</option>
                {isSuperAdmin && (
                  <option value="superadmin">0. Super Admin (Akses Semua Peran)</option>
                )}
              </select>
            </div>
            <div>
              <label className="text-[13px] font-medium text-[#475569]">Jabatan di Kop / TTD SKP</label>
              <input required value={jabatan} onChange={(e) => setJabatan(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm" />
            </div>
            {["penyuluh", "penyuluh_staf"].includes(role) && (
              <div className="sm:col-span-2">
                <label className="text-[13px] font-medium text-[#475569]">Koordinator Penyuluh Atasan Langsung</label>
                <select required value={koordinatorId} onChange={(e) => setKoordinatorId(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-sky-300 bg-sky-50/50 px-3 text-sm font-semibold">
                  <option value="">-- Pilih Koordinator Penyuluh --</option>
                  {koordinators.map((k) => (
                    <option key={k.id} value={k.id}>{k.nama_lengkap} ({(k.kecamatan_binaan || []).join(", ")})</option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="text-[13px] font-medium text-[#475569]">Email Login</label>
              <input type="email" required placeholder="penyuluh@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm" />
            </div>
            <div>
              <label className="text-[13px] font-medium text-[#475569]">Password Awal (Min. 6 Karakter)</label>
              <input type="text" required minLength={6} placeholder="pasaman2026" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm" />
              <p className="mt-1 text-[11px] text-slate-500">
                Beritahukan email &amp; password ini ke penyuluh/staf, lalu sarankan mereka menggantinya lewat menu <b>Profil &amp; Sandi</b>.
              </p>
            </div>
            <div className="sm:col-span-2">
              <label className="text-[13px] font-medium text-[#475569]">Wilayah Kecamatan Binaan</label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {KECAMATAN_PASAMAN.map((kec) => (
                  <button
                    key={kec}
                    type="button"
                    onClick={() => toggleKecamatan(kec)}
                    className={`rounded-full border px-3 py-1 text-xs font-bold transition-colors ${
                      kecamatan.includes(kec) ? "border-[#0369A1] bg-[#0369A1] text-white" : "border-slate-300 bg-slate-50 text-slate-600"
                    }`}
                  >
                    {kec}
                  </button>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <button type="submit" disabled={saving} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0369A1] px-5 text-xs font-extrabold text-white shadow-xs hover:bg-[#0284C7] disabled:opacity-50">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                {saving ? "Mendaftarkan Akun..." : "Simpan & Aktifkan Akun"}
              </button>
            </div>
          </form>
        </div>
      )}
      {/* SUB-TAB 3: PENGATURAN KOP & PEJABAT PENANDATANGAN SKP */}
      {subTab === "kop" && (
        <div className="space-y-6">
          <KopSuratEditorCard />

          <div className="rounded-2xl border border-sky-200 bg-sky-50/40 p-5 shadow-xs">
            <div className="flex items-center gap-2 border-b border-sky-200/80 pb-3">
              <UserCog className="h-5 w-5 text-[#0369A1]" />
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Profil Pejabat Penandatangan SKP (Kabid / Plt. / Plh.)
                </h2>
                <p className="text-xs text-slate-600">
                  Pilih jabatan yang aktif—hanya jabatan yang dipilih di bawah ini yang akan tercetak di file PDF SKP.
                </p>
              </div>
            </div>

            <form onSubmit={handleUpdateSelf} className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <label className="text-[13px] font-medium text-[#475569]">Status Jabatan di PDF SKP</label>
                <select
                  value={myJabatan}
                  onChange={(e) => setMyJabatan(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-extrabold text-slate-900"
                >
                  <option value="Kabid PDSPKP">Kabid PDSPKP</option>
                  <option value="Plt. Kabid PDSPKP">Plt. Kabid PDSPKP</option>
                  <option value="Plh. Kabid PDSPKP">Plh. Kabid PDSPKP</option>
                </select>
              </div>

              <div>
                <label className="text-[13px] font-medium text-[#475569]">Nama Lengkap &amp; Gelar</label>
                <input
                  required
                  value={myNama}
                  onChange={(e) => setMyNama(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold"
                />
              </div>

              <div>
                <label className="text-[13px] font-medium text-[#475569]">NIP Pejabat</label>
                <input
                  value={myNip}
                  onChange={(e) => setMyNip(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 tabular-nums text-sm"
                />
              </div>

              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={updatingSelf}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0369A1] px-5 text-xs font-extrabold text-white shadow-xs hover:bg-[#0284C7] disabled:opacity-50"
                >
                  {updatingSelf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {updatingSelf ? "Menyimpan..." : "Simpan Pilihan Pejabat Penandatangan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {editUser && (
        <div className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="animate-modal-panel max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-extrabold text-slate-900">Edit Data Pejabat / Staf / Penyuluh</h3>
              <button onClick={() => setEditUser(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditUser} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="text-[13px] font-medium text-[#475569]">Nama Lengkap &amp; Gelar</label>
                <input
                  required
                  value={editUser.nama_lengkap}
                  onChange={(e) => setEditUser({ ...editUser, nama_lengkap: e.target.value })}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-[13px] font-medium text-[#475569]">NIP</label>
                  <input
                    value={editUser.nip || ""}
                    onChange={(e) => setEditUser({ ...editUser, nip: e.target.value })}
                    className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 tabular-nums text-sm"
                  />
                </div>
                <div>
                  <label className="text-[13px] font-medium text-[#475569]">Peran</label>
                  <select
                    value={editUser.role}
                    onChange={(e) => setEditUser({ ...editUser, role: e.target.value })}
                    className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold"
                  >
                    <option value="penyuluh">Penyuluh Perikanan</option>
                    <option value="koordinator">Koordinator Penyuluh</option>
                    <option value="kabid">Kepala Bidang / Admin</option>
                    <option value="staf_bidang">Staf Bidang PDSPKP (Lihat &amp; Unduh SKP)</option>
                    <option value="penyuluh_staf">Penyuluh &amp; Staf Bidang</option>
                    {isSuperAdmin && (
                      <option value="superadmin">Super Admin (Semua Peran)</option>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[13px] font-medium text-[#475569]">Jabatan di Kop / TTD SKP</label>
                <input
                  required
                  value={editUser.jabatan || ""}
                  onChange={(e) => setEditUser({ ...editUser, jabatan: e.target.value })}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>

              {["penyuluh", "penyuluh_staf"].includes(editUser.role) && (
                <div>
                  <label className="text-[13px] font-medium text-[#475569]">Koordinator Penyuluh Atasan</label>
                  <select
                    value={editUser.koordinator_id || ""}
                    onChange={(e) => setEditUser({ ...editUser, koordinator_id: e.target.value })}
                    className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="">-- Pilih Koordinator --</option>
                    {koordinators.map((k) => (
                      <option key={k.id} value={k.id}>{k.nama_lengkap}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-[13px] font-medium text-[#475569]">Wilayah Kecamatan Binaan</label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {KECAMATAN_PASAMAN.map((kec) => {
                    const active = (editUser.kecamatan_binaan || []).includes(kec);
                    return (
                      <button
                        key={kec}
                        type="button"
                        onClick={() => {
                          const list = editUser.kecamatan_binaan || [];
                          setEditUser({
                            ...editUser,
                            kecamatan_binaan: active ? list.filter((x) => x !== kec) : [...list, kec],
                          });
                        }}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                          active ? "border-[#0369A1] bg-[#0369A1] text-white" : "border-slate-300 bg-slate-50 text-slate-600"
                        }`}
                      >
                        {kec}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t pt-3">
                <button type="button" onClick={() => setEditUser(null)} className="rounded-xl border border-slate-300 px-4 py-2 font-bold text-slate-700">
                  Batal
                </button>
                <button type="submit" disabled={savingEdit} className="inline-flex items-center gap-1.5 rounded-xl bg-[#0369A1] px-4 py-2 font-extrabold text-white hover:bg-[#0284C7]">
                  <Save className="h-4 w-4" /> {savingEdit ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
