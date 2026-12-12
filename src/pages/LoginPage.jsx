import { useEffect, useState } from "react";
import {
  ShieldCheck,
  LogIn,
  Loader2,
  UserPlus,
  ArrowLeft,
  KeyRound,
  MailCheck,
  FileSpreadsheet,
  BadgeCheck,
  Printer,
} from "lucide-react";
import { toast } from "sonner";
import { createProvisionClient, supabase } from "../lib/supabase";
import { KECAMATAN_PASAMAN } from "../lib/formSchemas";

export default function LoginPage({ onLoginSuccess }) {
  const [mode, setMode] = useState("login"); // "login" | "register" | "forgot"
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const [forgotQuery, setForgotQuery] = useState("");
  const [foundHint, setFoundHint] = useState(null);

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
      toast.success("Berhasil masuk ke PENA PDS PASAMAN!");
      if (onLoginSuccess) onLoginSuccess(data.user);
    } catch (err) {
      toast.error("Gagal login: " + (err.message || "Periksa Username / NIP & kata sandi Anda"));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setFoundHint(null);
    try {
      let targetEmail = forgotQuery.trim();
      if (!targetEmail.includes("@")) {
        const { data, error } = await supabase.rpc("get_masked_email_by_nip", {
          p_nip: targetEmail.replace(/\s+/g, ""),
        });
        if (error) throw error;
        const row = Array.isArray(data) ? data[0] : data;
        if (!row?.full_email) {
          throw new Error("NIP tidak ditemukan di database. Hubungi Admin BIDANG PDSPKP.");
        }
        setFoundHint(row);
        targetEmail = row.full_email;
      }

      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(targetEmail, {
        redirectTo: window.location.origin,
      });
      if (resetErr) throw resetErr;
      toast.success("Link atur ulang kata sandi telah dikirim ke email terdaftar Anda!");
    } catch (err) {
      toast.error(err.message || "Gagal memproses permintaan lupa kata sandi.");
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

      toast.success("Pendaftaran berhasil dikirim! Hubungi Admin/Kabid PDSPKP untuk mengaktifkan akun Anda.");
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
    <div className="grid min-h-screen w-full lg:grid-cols-2">
      {/* PANEL KIRI (50%): IDENTITAS & ILUSTRASI PERIKANAN PASAMAN */}
      <div className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-950 via-sky-950 to-emerald-950 p-7 text-white sm:p-12 lg:p-14">
        <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-sky-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -right-20 h-96 w-96 rounded-full bg-emerald-500/20 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-emerald-200">
            Sistem Terpadu Kabupaten Pasaman
          </span>
        </div>

        <div className="relative z-10 my-8 max-w-lg lg:my-0">
          <div className="inline-block rounded-3xl border border-white/20 bg-white p-2.5 shadow-2xl">
            <img
              src="/logo-pena-pds.png"
              alt="Logo PENA PDS Pasaman"
              className="h-24 w-24 object-contain sm:h-28 sm:w-28"
            />
          </div>

          <h1 className="mt-6 text-3xl font-black tracking-tight text-white sm:text-4xl">
            PENA PDS PASAMAN
          </h1>
          <p className="mt-2.5 text-base font-bold leading-snug text-emerald-200 sm:text-lg">
            Pelaporan Elektronik Kinerja dan Data Bidang Peningkatan Daya Saing
          </p>
          <p className="mt-1 text-sm font-semibold text-sky-200/90">
            Dinas Perikanan dan Pangan Kabupaten Pasaman
          </p>

          <div className="mt-8 hidden space-y-3 border-t border-white/15 pt-6 sm:block">
            <div className="flex items-center gap-3 text-xs text-slate-200">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-emerald-300">
                <FileSpreadsheet className="h-4 w-4" />
              </div>
              <span>7 Modul Pelaporan Lapangan &amp; Impor Template Excel Terintegrasi</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-200">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sky-300">
                <BadgeCheck className="h-4 w-4" />
              </div>
              <span>Validasi Berjenjang Penyuluh, Koordinator &amp; Kepala Bidang</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-200">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-amber-300">
                <Printer className="h-4 w-4" />
              </div>
              <span>Penerbitan Bukti Dukung SKP Digital Bertanda Tangan Elektronik</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-400">
          © {new Date().getFullYear()} Bidang PDSPKP — Dinas Perikanan dan Pangan Kabupaten Pasaman
        </div>
      </div>

      {/* PANEL KANAN (50%): FORM LOGIN BERLATAR PUTIH BERSIH */}
      <div className="flex items-center justify-center bg-white p-6 sm:p-12 lg:p-16">
        <div className={`w-full ${mode === "register" ? "max-w-lg" : "max-w-md"}`}>
          {mode === "login" && (
            <>
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Selamat Datang!
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                Silakan masuk menggunakan akun resmi Anda untuk mulai menginput data lapangan, memantau perkembangan pelaku usaha perikanan, dan menyusun laporan kinerja penyuluh secara terpadu.
              </p>

              <form onSubmit={handleLogin} className="mt-7 space-y-4">
                <div>
                  <label className="text-xs font-extrabold tracking-wide text-slate-700">
                    Username / NIP
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Masukkan NIP (18 digit) atau Email resmi"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-slate-50/60 px-3.5 text-sm font-medium text-slate-900 transition-colors focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-extrabold tracking-wide text-slate-700">
                      Kata Sandi
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setFoundHint(null);
                        setMode("forgot");
                      }}
                      className="text-xs font-bold text-emerald-700 hover:underline"
                    >
                      Lupa Email / Kata Sandi?
                    </button>
                  </div>
                  <input
                    type="password"
                    required
                    placeholder="Masukkan kata sandi Anda"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-slate-50/60 px-3.5 text-sm font-medium text-slate-900 transition-colors focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 text-sm font-extrabold text-white shadow-md transition-colors hover:bg-emerald-800 disabled:opacity-50"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
                  {loading ? "Memverifikasi Akun..." : "Masuk ke Aplikasi"}
                </button>

                <div className="border-t border-slate-200 pt-5 text-center">
                  <p className="text-xs text-slate-500">Penyuluh Perikanan belum memiliki akun?</p>
                  <button
                    type="button"
                    onClick={() => setMode("register")}
                    className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50/70 py-2.5 text-xs font-extrabold text-emerald-800 transition-colors hover:bg-emerald-100"
                  >
                    <UserPlus className="h-4 w-4" /> Daftar Akun Penyuluh Baru
                  </button>
                </div>
              </form>
            </>
          )}
          {mode === "forgot" && (
            <>
              <h2 className="text-2xl font-extrabold text-slate-900">Pemulihan Akun</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Masukkan NIP atau Email Anda untuk mengecek alamat email terdaftar dan mengirim tautan atur ulang kata sandi.
              </p>

              <form onSubmit={handleForgotSubmit} className="mt-6 space-y-4 text-xs">
                <div>
                  <label className="font-extrabold text-slate-700">
                    Username / NIP atau Email Terdaftar
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ketik NIP (18 digit) atau Email Anda"
                    value={forgotQuery}
                    onChange={(e) => setForgotQuery(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-slate-50/60 px-3.5 text-sm font-medium focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>

                {foundHint && (
                  <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-900">
                    <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                    <div>
                      <p className="font-extrabold">Akun Ditemukan: {foundHint.nama_lengkap}</p>
                      <p className="mt-0.5">
                        Email terdaftar: <b className="font-mono">{foundHint.masked_email}</b>. Silakan cek kotak masuk/spam email tersebut untuk klik tautan ganti kata sandi.
                      </p>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-sm font-extrabold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                  {loading ? "Memproses..." : "Cek Email & Kirim Link Reset Sandi"}
                </button>

                <p className="rounded-xl bg-amber-50 p-3 text-[11px] text-amber-900">
                  Jika email lama sudah tidak aktif, hubungi <b>Admin BIDANG PDSPKP</b> untuk memperbarui email atau membuatkan sandi baru.
                </p>

                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="flex w-full items-center justify-center gap-1.5 py-2 text-xs font-bold text-slate-600 hover:text-slate-900"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Halaman Login
                </button>
              </form>
            </>
          )}

          {mode === "register" && (
            <>
              <h2 className="text-2xl font-extrabold text-slate-900">Pendaftaran Penyuluh Baru</h2>
              <p className="mt-1 text-xs text-slate-600">
                Lengkapi biodata dan wilayah kerja Anda di Kabupaten Pasaman untuk mengajukan aktivasi akun.
              </p>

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
            </>
          )}

          <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-[11px] text-slate-600">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
            <p>
              {mode === "login"
                ? "Gunakan Username / NIP resmi yang terdaftar pada Dinas Perikanan dan Pangan Kabupaten Pasaman."
                : "Setelah mendaftar, akun Penyuluh akan diaktifkan oleh Admin/Kabid PDSPKP sebelum dapat digunakan masuk."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
