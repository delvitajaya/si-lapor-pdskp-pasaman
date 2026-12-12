import { useEffect, useState } from "react";
import { UserCog, KeyRound, Save, X, Loader2, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../lib/supabase";

export default function MyProfileModal({ open, onClose, profile, onUpdated }) {
  const [nama, setNama] = useState("");
  const [nip, setNip] = useState("");
  const [email, setEmail] = useState("");
  const [savingBio, setSavingBio] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [savingPass, setSavingPass] = useState(false);

  useEffect(() => {
    if (open && profile) {
      setNama(profile.nama_lengkap || "");
      setNip(profile.nip || "");
      setEmail(profile.email || "");
      setNewPassword("");
      setConfirmPassword("");
    }
  }, [open, profile]);

  if (!open || !profile) return null;

  const handleUpdateBio = async (e) => {
    e.preventDefault();
    if (!nama.trim()) return toast.error("Nama lengkap wajib diisi.");
    setSavingBio(true);
    try {
      const cleanEmail = email.trim();
      const emailChanged = cleanEmail && cleanEmail !== profile.email;

      if (emailChanged) {
        const { error: authErr } = await supabase.auth.updateUser({ email: cleanEmail });
        if (authErr) throw authErr;
      }

      const { error: profErr } = await supabase
        .from("profiles")
        .update({
          nama_lengkap: nama.trim(),
          nip: nip.trim(),
          email: cleanEmail || profile.email,
        })
        .eq("id", profile.id);
      if (profErr) throw profErr;

      toast.success(
        emailChanged
          ? "Biodata & Email diperbarui! Cek kotak masuk email baru Anda jika diminta konfirmasi."
          : "Nama & NIP berhasil diperbarui!"
      );
      onUpdated();
    } catch (err) {
      toast.error("Gagal memperbarui profil: " + (err.message || "Error"));
    } finally {
      setSavingBio(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      return toast.error("Kata sandi baru minimal 6 karakter.");
    }
    if (newPassword !== confirmPassword) {
      return toast.error("Konfirmasi kata sandi tidak cocok!");
    }
    setSavingPass(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      toast.success("Kata sandi berhasil diperbarui! Gunakan sandi baru ini saat login berikutnya.");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      toast.error("Gagal mengganti kata sandi: " + (err.message || "Error"));
    } finally {
      setSavingPass(false);
    }
  };

  return (
    <div className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="animate-modal-panel max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-[#0369A1]">
              <UserCog className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Pengaturan Profil &amp; Kata Sandi</h3>
              <p className="text-xs text-slate-500">Perbarui nama, NIP, email login, atau kata sandi akun Anda</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleUpdateBio} className="mt-4 space-y-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs">
          <p className="text-[13px] font-bold text-[#0369A1]">1. Identitas &amp; Email Login</p>

          <div>
            <label className="text-[13px] font-medium text-[#475569]">Nama Lengkap &amp; Gelar</label>
            <input
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 focus:border-[#0284C7] focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[13px] font-medium text-[#475569]">NIP (Untuk Login &amp; Kop SKP)</label>
              <input
                value={nip}
                onChange={(e) => setNip(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 tabular-nums text-sm focus:border-[#0284C7] focus:outline-none"
              />
            </div>

            <div>
              <label className="text-[13px] font-medium text-[#475569]">Email Akun</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-[#0284C7] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingBio}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0369A1] px-4 text-xs font-extrabold text-white shadow-xs hover:bg-[#0284C7] disabled:opacity-50"
          >
            {savingBio ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {savingBio ? "Menyimpan..." : "Simpan Perubahan Biodata"}
          </button>
        </form>

        <form onSubmit={handleChangePassword} className="mt-4 space-y-3 rounded-2xl border border-sky-200 bg-sky-50/40 p-4 text-xs">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-[13px] font-bold text-[#0369A1]">
              <KeyRound className="h-4 w-4 text-[#0284C7]" /> 2. Ganti Kata Sandi Baru
            </p>
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0369A1] hover:underline"
            >
              {showPass ? <><EyeOff className="h-3.5 w-3.5" /> Sembunyikan</> : <><Eye className="h-3.5 w-3.5" /> Tampilkan Sandi</>}
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[13px] font-medium text-[#475569]">Kata Sandi Baru (Min. 6 Karakter)</label>
              <input
                type={showPass ? "text" : "password"}
                required
                minLength={6}
                placeholder="Masukkan sandi baru"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-[#0284C7] focus:outline-none"
              />
            </div>

            <div>
              <label className="text-[13px] font-medium text-[#475569]">Ulangi Kata Sandi Baru</label>
              <input
                type={showPass ? "text" : "password"}
                required
                minLength={6}
                placeholder="Ketik ulang sandi baru"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-[#0284C7] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingPass}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0369A1] px-4 text-xs font-extrabold text-white shadow-xs hover:bg-[#0284C7] disabled:opacity-50"
          >
            {savingPass ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            {savingPass ? "Memperbarui Sandi..." : "Perbarui Kata Sandi"}
          </button>
        </form>
      </div>
    </div>
  );
}
