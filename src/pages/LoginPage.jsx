import { useEffect, useState } from "react";
import { ShieldCheck, LogIn, Loader2, Fish, UserPlus, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { createProvisionClient, supabase } from "../lib/supabase";
import { KECAMATAN_PASAMAN } from "../lib/formSchemas";

export default function LoginPage({ onLoginSuccess }) {
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  // State Form Registrasi Penyuluh
  const [koordinators, setKoordinators] = useState([]);
  const [regNama, setRegNama] = useState("");
  const [regNip, setRegNip] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regKoordinatorId, setRegKoordinatorId] = useState("");
  const [regKecamatan, setRegKecamatan] = useState([]);

  useEffect(() => {
    if (mode === "register") {
      supabase.rpc("get_active_koordinators").then(({ data }) => {
        setKoordinators(data || []);
      });
    }
  }, [mode]);
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      let loginEmail = identifier.trim();
      if (!loginEmail.includes("@")) {
        const cleanNip = loginEmail.replace(/\s+/g, "");
        const { data: foundEmail, error: rpcErr } = await supabase.rpc("get_email_by_nip", { p_nip: cleanNip });
        if (rpcErr) throw rpcErr;
        if (!foundEmail) {
          throw new Error("NIP tidak ditemukan atau akun belum diaktifkan oleh Admin Kabid.");
        }
        loginEmail = foundEmail;
      }

      const { data, error } = await supabase.auth.signInWithPassword({ email: loginEmail, password });
      if (error) throw error;
      toast.success("Berhasil masuk ke SI-LAPOR BIDANG PDSPKP Kabupaten Pasaman!");
      if (onLoginSuccess) onLoginSuccess(data.user);
    } catch (err) {
      toast.error("Gagal login: " + (err.message || "Periksa NIP/Email & kata sandi Anda"));
    } finally {
      setLoading(false);
    }
  };

  const toggleRegKec = (kec) => {
    setRegKecamatan((prev) => (prev.includes(kec) ? prev.filter((x) => x !== kec) : [...prev, kec]));
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!regKecamatan.length) return toast.error("Pilih minimal 1 wilayah kecamatan binaan Anda.");
    if (!regKoordinatorId) return toast.error("Pilih Koordinator Penyuluh atasan langsung Anda.");

    setLoading(true);
    try {
      const regClient = createProvisionClient();
      const { data: authData, error: authErr } = await regClient.auth.signUp({
        email: regEmail.trim(),
        password: regPassword,
      });
      if (authErr) throw authErr;
      if (!authData?.user?.id) throw new Error("Gagal mendaftarkan akun pengguna.");

      const { error: profErr } = await regClient.from("profiles").insert({
        id: authData.user.id,
        email: regEmail.trim(),
        nama_lengkap: regNama.trim(),
        nip: regNip.trim(),
        jabatan: "Penyuluh Perikanan",
        role: "penyuluh",
        kecamatan_binaan: regKecamatan,
        koordinator_id: regKoordinatorId,
        aktif: false,
      });
      if (profErr) throw profErr;

      toast.success("Pendaftaran berhasil dikirim! Silakan hubungi Admin/Kabid PDSPKP untuk mengaktifkan akun Anda.");
      setRegNama("");
      setRegNip("");
      setRegEmail("");
      setRegPassword("");
      setRegKecamatan([]);
      setMode("login");
    } catch (err) {
      toast.error("Gagal mendaftar: " + (err.message || "Periksa kembali data Anda"));
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 via-blue-950 to-emerald-950 p-4">
      <div className={`w-full ${mode === "register" ? "max-w-xl" : "max-w-md"} rounded-3xl border border-white/15 bg-white p-6 shadow-2xl sm:p-8`}>
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-700 text-white shadow-lg">
          <Fish className="h-8 w-8" />
        </div>
        <h1 className="mt-3 text-center text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
          SI-LAPOR BIDANG PDSPKP
        </h1>
        <p className="mt-1 text-center text-xs font-semibold text-slate-500">
          {mode === "login"
            ? "Sistem Pelaporan Bulanan & Validasi SKP Penyuluh Perikanan — Kabupaten Pasaman"
            : "Formulir Pendaftaran Akun Khusus Penyuluh Perikanan"}
        </p>

        {mode === "login" ? (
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

            <div className="border-t pt-4 text-center">
              <p className="text-xs text-slate-500">Penyuluh Perikanan belum memiliki akun?</p>
              <button
                type="button"
                onClick={() => setMode("register")}
                className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50/70 py-2.5 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100"
              >
                <UserPlus className="h-4 w-4" /> Daftar Akun Penyuluh Baru
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="mt-5 space-y-3.5 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="font-bold text-slate-700">Nama Lengkap &amp; Gelar</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Budi Santoso, S.Pi"
                  value={regNama}
                  onChange={(e) => setRegNama(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700">NIP / Nomor Induk</label>
                <input
                  type="text"
                  required
                  placeholder="198501012010011001"
                  value={regNip}
                  onChange={(e) => setRegNip(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="font-bold text-slate-700">Email Aktif</label>
                <input
                  type="email"
                  required
                  placeholder="penyuluh@gmail.com"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700">Buat Kata Sandi (Min. 6 Karakter)</label>
                <input
                  type="text"
                  required
                  minLength={6}
                  placeholder="pasaman2026"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm"
                />
              </div>
            </div>

            <div>
              <label className="font-bold text-slate-700">Koordinator Penyuluh Atasan Langsung</label>
              <select
                required
                value={regKoordinatorId}
                onChange={(e) => setRegKoordinatorId(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-amber-300 bg-amber-50/50 px-3 text-sm font-semibold"
              >
                <option value="">-- Pilih Koordinator Penyuluh Anda --</option>
                {koordinators.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama_lengkap} ({(k.kecamatan_binaan || []).join(", ")})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold text-slate-700">Pilih Wilayah Kecamatan Binaan Anda</label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {KECAMATAN_PASAMAN.map((kec) => {
                  const active = regKecamatan.includes(kec);
                  return (
                    <button
                      key={kec}
                      type="button"
                      onClick={() => toggleRegKec(kec)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                        active ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-300 bg-slate-50 text-slate-600"
                      }`}
                    >
                      {kec}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 text-sm font-extrabold text-white shadow-md hover:bg-emerald-800 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
              {loading ? "Mengirim Pendaftaran..." : "Kirim Pendaftaran Akun"}
            </button>

            <button
              type="button"
              onClick={() => setMode("login")}
              className="flex w-full items-center justify-center gap-1.5 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Halaman Login
            </button>
          </form>
        )}

        <div className="mt-5 flex items-start gap-2 rounded-2xl border border-blue-100 bg-blue-50/70 p-3 text-[11px] text-blue-900">
          <ShieldCheck className="h-4 w-4 shrink-0 text-blue-700" />
          <p>
            {mode === "login"
              ? "Login mendukung NIP maupun Email terdaftar. Akun dikelola oleh BIDANG PDSPKP Kabupaten Pasaman."
              : "Setelah mendaftar, akun Penyuluh akan diaktifkan oleh Admin/Kabid PDSPKP sebelum dapat digunakan masuk."}
          </p>
        </div>
      </div>
    </div>
  );
}
