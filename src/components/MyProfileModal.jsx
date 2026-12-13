import { useEffect, useState } from "react";
import { X, Save, KeyRound, UserCog, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../lib/supabase";
import { KECAMATAN_PASAMAN } from "../lib/formSchemas";
import { APP_VERSION } from "../lib/appVersion";
import { fetchLatestApkRelease } from "./AppUpdateBanner";

export default function MyProfileModal({ open, onClose, profile, onUpdated }) {
  const [nama, setNama] = useState("");
  const [nip, setNip] = useState("");
  const [jabatan, setJabatan] = useState("");
  const [kecamatan, setKecamatan] = useState([]);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && profile) {
      setNama(profile.nama_lengkap || "");
      setNip(profile.nip || "");
      setJabatan(profile.jabatan || "");
      setKecamatan(profile.kecamatan_binaan || []);
      setNewPassword("");
      setConfirmPassword("");
    }
  }, [open, profile]);

  if (!open || !profile) return null;

  const toggleKec = (kec) => {
    setKecamatan((prev) => (prev.includes(kec) ? prev.filter((x) => x !== kec) : [...prev, kec]));
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    try {
      const info = await fetchLatestApkRelease();
      if (info?.hasNewer) {
        toast.success(`Versi baru v${info.version} tersedia! Membuka halaman unduhan...`);
        window.open(info.downloadUrl, "_blank");
      } else {
        toast.info(`Aplikasi Anda sudah menggunakan versi terbaru (v${APP_VERSION}).`);
      }
    } catch {
      toast.error("Gagal mengecek pembaruan. Pastikan internet terhubung.");
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (newPassword && newPassword.length < 6) {
      return toast.error("Kata sandi baru minimal 6 karakter.");
    }
    if (newPassword && newPassword !== confirmPassword) {
      return toast.error("Konfirmasi kata sandi baru tidak cocok.");
    }

    setSaving(true);
    try {
      const { error: profErr } = await supabase
        .from("profiles")
        .update({
          nama_lengkap: nama.trim(),
          nip: nip.trim(),
          jabatan: jabatan.trim(),
          kecamatan_binaan: kecamatan,
        })
        .eq("id", profile.id);
      if (profErr) throw profErr;

      if (newPassword) {
        const { error: passErr } = await supabase.auth.updateUser({ password: newPassword });
        if (passErr) throw passErr;
      }

      toast.success(
        newPassword
          ? "Biodata & kata sandi baru berhasil disimpan!"
          : "Biodata profil Anda berhasil diperbarui!"
      );
      if (onUpdated) onUpdated();
      onClose();
    } catch (err) {
      toast.error("Gagal memperbarui profil: " + (err.message || "Terjadi kesalahan"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs">
      <div className="animate-modal-panel flex max-h-[92vh] w-full max-w-lg flex-col rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div className="flex items-center gap-2">
            <UserCog className="h-5 w-5 text-[#0369A1]" />
            <h2 className="text-base font-extrabold text-slate-900">Profil &amp; Ganti Kata Sandi</h2>
          </div>
          <button onClick={onClose} className="rounded-xl p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex-1 space-y-3.5 overflow-y-auto p-5 text-xs">
          <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3 text-slate-700">
            <p className="font-bold text-slate-900">Email Login: {profile.email}</p>
            <p className="mt-0.5 text-[11px]">
              Perubahan Nama, NIP, Jabatan, dan Wilayah Binaan langsung otomatis muncul pada cetak dokumen PDF SKP Anda.
            </p>
          </div>

          <div>
            <label className="text-[13px] font-medium text-[#475569]">Nama Lengkap &amp; Gelar</label>
            <input
              type="text"
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[13px] font-medium text-[#475569]">NIP / Nomor Induk</label>
              <input
                type="text"
                value={nip}
                onChange={(e) => setNip(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 tabular-nums text-sm"
              />
            </div>
            <div>
              <label className="text-[13px] font-medium text-[#475569]">Jabatan</label>
              <input
                type="text"
                value={jabatan}
                onChange={(e) => setJabatan(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="text-[13px] font-medium text-[#475569]">Wilayah Kecamatan Binaan / Kerja</label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {KECAMATAN_PASAMAN.map((kec) => {
                const active = kecamatan.includes(kec);
                return (
                  <button
                    key={kec}
                    type="button"
                    onClick={() => toggleKec(kec)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      active ? "border-[#0369A1] bg-[#0369A1] text-white" : "border-slate-300 bg-slate-50 text-slate-600"
                    }`}
                  >
                    {kec}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-slate-200 pt-3">
            <p className="flex items-center gap-1.5 font-extrabold text-slate-900">
              <KeyRound className="h-3.5 w-3.5 text-amber-500" /> Ganti Kata Sandi (Opsional)
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Kosongkan kolom di bawah ini jika Anda tidak ingin mengubah kata sandi saat ini.
            </p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-[13px] font-medium text-[#475569]">Kata Sandi Baru</label>
                <input
                  type="password"
                  minLength={6}
                  placeholder="Minimal 6 karakter"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="text-[13px] font-medium text-[#475569]">Ulangi Kata Sandi Baru</label>
                <input
                  type="password"
                  minLength={6}
                  placeholder="Ketik ulang sandi baru"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-sky-200 bg-sky-50/60 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-slate-900">Versi Aplikasi: v{APP_VERSION}</p>
                <p className="text-[11px] text-slate-600">Cek rilis pembaruan APK resmi PENA PDS Pasaman.</p>
              </div>
              <button
                type="button"
                disabled={checkingUpdate}
                onClick={handleCheckUpdate}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0369A1] px-3 py-2 text-[11px] font-extrabold text-white hover:bg-[#0284C7] disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${checkingUpdate ? "animate-spin" : ""}`} />
                {checkingUpdate ? "Mengecek..." : "Cek Update APK"}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0369A1] text-sm font-extrabold text-white shadow-md hover:bg-[#0284C7] disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? "Menyimpan..." : "Simpan Perubahan Profil"}
          </button>
        </form>
      </div>
    </div>
  );
}
