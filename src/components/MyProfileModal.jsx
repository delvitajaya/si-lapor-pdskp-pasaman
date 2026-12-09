import { useEffect, useState } from "react";
import { UserCog, KeyRound, Save, Loader2, X, CheckCircle2, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../lib/supabase";

export default function MyProfileModal({ open, onClose, profile, onUpdated }) {
  const [nama, setNama] = useState("");
  const [nip, setNip] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [pwSuccess, setPwSuccess] = useState(false);

  useEffect(() => {
    if (open && profile) {
      setNama(profile.nama_lengkap || "");
      setNip(profile.nip || "");
      setNewPassword("");
      setConfirmPassword("");
      setPwSuccess(false);
    }
  }, [open, profile]);

  if (!open || !profile) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    if (!nama.trim()) return toast.error("Nama lengkap wajib diisi.");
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
        })
        .eq("id", profile.id);
      if (profErr) throw profErr;

      if (newPassword) {
        const { error: pwErr } = await supabase.auth.updateUser({ password: newPassword });
        if (pwErr) throw pwErr;
        if (onUpdated) onUpdated();
        setPwSuccess(true);
        return;
      }

      toast.success("Data profil Anda berhasil diperbarui!");
      if (onUpdated) onUpdated();
      onClose();
    } catch (err) {
      toast.error("Gagal memperbarui profil: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
        {pwSuccess ? (
          <div className="py-4 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-10 w-10" />
            </div>
            <h3 className="mt-4 text-lg font-extrabold text-slate-900">
              Kata Sandi Berhasil Diubah!
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Pembaruan kata sandi untuk akun <b>{nama}</b> (NIP: <span className="font-mono">{nip || "-"}</span>) telah tersimpan. Mulai sekarang silakan gunakan kata sandi baru Anda saat masuk ke aplikasi.
            </p>
            <button
              type="button"
              onClick={() => {
                setPwSuccess(false);
                onClose();
              }}
              className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 text-sm font-extrabold text-white shadow-md hover:bg-emerald-800"
            >
              Lanjut Masuk ke Dashboard <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <UserCog className="h-5 w-5 text-emerald-700" />
                <h3 className="text-base font-extrabold text-slate-900">Edit Profil &amp; Kata Sandi</h3>
              </div>
              <button onClick={onClose} className="rounded-xl p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700">Email Login Terdaftar</label>
                <input
                  disabled
                  value={profile.email || "-"}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 font-mono text-slate-600"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700">Nama Lengkap &amp; Gelar</label>
                <input
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700">NIP / Nomor Induk</label>
                <input
                  value={nip}
                  onChange={(e) => setNip(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm"
                />
              </div>

              <div className="border-t pt-3">
                <p className="flex items-center gap-1.5 font-extrabold text-slate-800">
                  <KeyRound className="h-3.5 w-3.5 text-amber-600" /> Ganti Kata Sandi (Opsional)
                </p>
                <p className="text-[11px] text-slate-500">Kosongkan jika tidak ingin mengubah kata sandi.</p>

                <div className="mt-2 space-y-2.5">
                  <input
                    type="password"
                    minLength={6}
                    placeholder="Kata sandi baru (min. 6 karakter)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
                  />
                  <input
                    type="password"
                    minLength={6}
                    placeholder="Ulangi kata sandi baru"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t pt-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-300 px-4 py-2 font-bold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 font-extrabold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {saving ? "Menyimpan..." : "Simpan Profil"}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
