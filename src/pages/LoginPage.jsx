import { useState } from "react";
import { ShieldCheck, LogIn, Loader2, Fish } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../lib/supabase";

export default function LoginPage({ onLoginSuccess }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      let loginEmail = identifier.trim();

      // Jika input tidak mengandung '@', anggap pengguna memasukkan NIP
      if (!loginEmail.includes("@")) {
        const cleanNip = loginEmail.replace(/\s+/g, "");
        const { data: foundEmail, error: rpcErr } = await supabase.rpc("get_email_by_nip", {
          p_nip: cleanNip,
        });
        if (rpcErr) throw rpcErr;
        if (!foundEmail) {
          throw new Error("NIP tidak ditemukan atau akun sedang dinonaktifkan.");
        }
        loginEmail = foundEmail;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password,
      });
      if (error) throw error;
      toast.success("Berhasil masuk ke SI-LAPOR BIDANG PDSPKP Kabupaten Pasaman!");
      if (onLoginSuccess) onLoginSuccess(data.user);
    } catch (err) {
      toast.error("Gagal login: " + (err.message || "Periksa NIP/Email & kata sandi Anda"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 via-blue-950 to-emerald-950 p-4">
      <div className="w-full max-w-md rounded-3xl border border-white/15 bg-white p-7 shadow-2xl sm:p-8">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-700 text-white shadow-lg">
          <Fish className="h-9 w-9" />
        </div>
        <h1 className="mt-4 text-center text-2xl font-extrabold tracking-tight text-slate-900">
          SI-LAPOR BIDANG PDSPKP
        </h1>
        <p className="mt-1 text-center text-xs font-semibold text-slate-500">
          Sistem Pelaporan Bulanan &amp; Validasi SKP Penyuluh Perikanan<br />
          BIDANG PDSPKP Kabupaten Pasaman
        </p>

        <form onSubmit={handleLogin} className="mt-6 space-y-4">
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              NIP atau Email Pengguna
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: 198404042010011018 atau nama@email.com"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm font-medium focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Kata Sandi
            </label>
            <input
              type="password"
              required
              placeholder="Masukkan kata sandi"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm font-medium focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 text-sm font-extrabold text-white shadow-md hover:bg-emerald-800 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
            {loading ? "Memverifikasi..." : "Masuk Aplikasi"}
          </button>
        </form>

        <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-blue-100 bg-blue-50/70 p-3 text-[11px] text-blue-900">
          <ShieldCheck className="h-4 w-4 shrink-0 text-blue-700" />
          <p>
            Login dapat menggunakan <b>NIP (18 digit)</b> maupun <b>Email terdaftar</b>. Akun dikelola oleh Admin BIDANG PDSPKP Kabupaten Pasaman.
          </p>
        </div>
      </div>
    </div>
  );
}
