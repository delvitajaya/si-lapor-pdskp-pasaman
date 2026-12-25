import { useEffect, useState } from "react";
import {
  FileText,
  PlusCircle,
  Users,
  PenTool,
  LogOut,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileDown,
  UserCog,
  Shield,
  Sparkles,
  FileSpreadsheet,
  BadgeCheck,
  Printer,
  ChevronUp,
  ChevronDown,
  Trash2,
  WifiOff,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "./lib/supabase";
import { JENIS_LAPORAN_MAP, NAMA_BULAN, STATUS_LABELS } from "./lib/formSchemas";
import { generateSkpPdf } from "./lib/pdfSkpGenerator";
import { initNativePushNotifications } from "./lib/pushNotifications";
import {
  getOfflineCache,
  getOfflineQueue,
  removeFromOfflineQueue,
  saveOfflineCache,
} from "./lib/offlineQueue";
import LoginPage from "./pages/LoginPage";
import SignaturePadModal from "./components/SignaturePadModal";
import AdminUsersPanel from "./components/AdminUsersPanel";
import LaporanFormModal from "./components/LaporanFormModal";
import RekapKabupatenBar from "./components/RekapKabupatenBar";
import MyProfileModal from "./components/MyProfileModal";
import NotificationBell from "./components/NotificationBell";
import AppUpdateBanner from "./components/AppUpdateBanner";

export default function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== "undefined" ? navigator.onLine : true));
  const [offlineQueue, setOfflineQueue] = useState(() => getOfflineQueue());
  const [syncingOffline, setSyncingOffline] = useState(false);
  const [profile, setProfile] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [laporanList, setLaporanList] = useState([]);
  const [tab, setTab] = useState("laporan");
  const [impersonateUserId, setImpersonateUserId] = useState("self");
  const [showGuide, setShowGuide] = useState(() => localStorage.getItem("pena_hide_guide") === "0");
  const [filterJenis, setFilterJenis] = useState("semua");
  const [filterBulan, setFilterBulan] = useState(0);
  const [filterStatus, setFilterStatus] = useState("semua");
  const [ttdOpen, setTtdOpen] = useState(false);
  const [myProfileOpen, setMyProfileOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedLaporan, setSelectedLaporan] = useState(null);

  const toggleGuide = () => {
    setShowGuide((prev) => {
      const next = !prev;
      localStorage.setItem("pena_hide_guide", next ? "0" : "1");
      return next;
    });
  };
  const loadAllData = async (uid) => {
    setDataLoading(true);
    setOfflineQueue(getOfflineQueue());
    try {
      if (!navigator.onLine) {
        const cachedMyProf = getOfflineCache(`myProf_${uid}`);
        const cachedAllProf = getOfflineCache("allProf", []);
        const cachedLap = getOfflineCache("lapData", []);
        if (cachedMyProf) {
          setProfile(cachedMyProf);
        }
        setProfiles(cachedAllProf);
        setLaporanList(cachedLap);
        return;
      }

      const [{ data: myProf }, { data: allProf }, { data: lapData }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", uid).single(),
        supabase.from("profiles").select("*").order("nama_lengkap", { ascending: true }),
        supabase.from("laporan_bulanan").select("*").order("updated_at", { ascending: false }),
      ]);
      if (myProf) {
        setProfile(myProf);
        saveOfflineCache(`myProf_${uid}`, myProf);
        initNativePushNotifications(uid);
      }
      if (allProf) {
        setProfiles(allProf);
        saveOfflineCache("allProf", allProf);
      }
      if (lapData) {
        setLaporanList(lapData);
        saveOfflineCache("lapData", lapData);
      }
    } catch {
      const cachedMyProf = getOfflineCache(`myProf_${uid}`);
      if (cachedMyProf) setProfile(cachedMyProf);
      setProfiles(getOfflineCache("allProf", []));
      setLaporanList(getOfflineCache("lapData", []));
    } finally {
      setDataLoading(false);
    }
  };

  const syncOfflineReports = async (uid) => {
    const queue = getOfflineQueue();
    if (!queue.length || !navigator.onLine) return;

    setSyncingOffline(true);
    let berhasil = 0;
    try {
      for (const item of queue) {
        const { data: ins, error } = await supabase
          .from("laporan_bulanan")
          .insert({
            penyuluh_id: item.penyuluh_id,
            koordinator_id: item.koordinator_id,
            jenis_laporan: item.jenis,
            bulan: Number(item.bulan),
            tahun: Number(item.tahun),
            kecamatan: item.kecamatan,
            status: item.nextStatus || "draft",
            updated_at: new Date().toISOString(),
          })
          .select()
          .single();

        if (error) continue;

        const itemsToInsert = (item.rows || []).map((r, i) => ({
          laporan_id: ins.id,
          urutan: i + 1,
          data_json: r,
        }));
        const { error: itemErr } = await supabase.from("laporan_items").insert(itemsToInsert);
        if (!itemErr) {
          removeFromOfflineQueue(item.localId);
          berhasil += 1;
        }
      }

      setOfflineQueue(getOfflineQueue());
      if (berhasil > 0) {
        toast.success(`Sinyal terhubung! ${berhasil} laporan offline berhasil dikirim ke server.`);
        if (uid) loadAllData(uid);
      }
    } finally {
      setSyncingOffline(false);
    }
  };
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      supabase.auth.getSession().then(({ data: { session: s } }) => {
        if (s?.user?.id) syncOfflineReports(s.user.id);
      });
    };
    const handleOffline = () => {
      setIsOnline(false);
      toast.warning("Koneksi internet terputus. Aplikasi beralih ke Mode Offline.");
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      if (s?.user?.id) {
        loadAllData(s.user.id).finally(() => setAuthLoading(false));
        if (navigator.onLine) syncOfflineReports(s.user.id);
      } else {
        setAuthLoading(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "TOKEN_REFRESHED") return;
      setSession(s);
      if (s?.user?.id) {
        loadAllData(s.user.id);
        if (event === "PASSWORD_RECOVERY") {
          setMyProfileOpen(true);
          toast.info("Silakan masukkan kata sandi baru Anda pada kolom Ganti Kata Sandi!");
        }
      } else {
        setProfile(null);
      }
    });

    return () => listener?.subscription?.unsubscribe();
  }, []);

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#0F172A] to-[#0369A1] text-white">
        <div className="text-center">
          <img
            src="/logo-pena-pds.png"
            alt="Logo PENA PDS"
            className="mx-auto h-20 w-20 animate-pulse rounded-3xl bg-white p-1.5 shadow-lg"
          />
          <p className="mt-3 text-sm font-bold tracking-wide">Memuat PENA PDS PASAMAN...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <LoginPage onLoginSuccess={(u) => loadAllData(u.id)} />;
  }
  if (!profile || profile.aktif === false) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-4">
        <div className="max-w-md rounded-3xl border bg-white p-7 text-center shadow-lg">
          <AlertCircle className="mx-auto h-11 w-11 text-amber-500" />
          <h2 className="mt-3 text-lg font-extrabold text-slate-900">
            {profile?.aktif === false ? "Akun Belum Diaktifkan / Nonaktif" : "Profil Akun Belum Terdaftar"}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            {profile?.aktif === false
              ? "Akun Anda sedang menunggu persetujuan aktivasi atau telah dinonaktifkan oleh Admin Bidang PDS - DPP Kabupaten Pasaman."
              : `User ID Anda: ${session.user.id}. Hubungi Admin Bidang PDS - DPP Kabupaten Pasaman untuk mengaktifkan peran Anda.`}
          </p>
          <button
            onClick={() => supabase.auth.signOut()}
            className="mt-5 rounded-xl bg-[#0369A1] px-5 py-2.5 text-xs font-bold text-white"
          >
            Keluar
          </button>
        </div>
      </div>
    );
  }

  const isSuperAdmin = profile.role === "superadmin";
  const targetUser =
    isSuperAdmin && impersonateUserId !== "self"
      ? profiles.find((p) => p.id === impersonateUserId)
      : null;
  const effectiveProfile = targetUser || profile;
  const activeRole = effectiveProfile.role;

  const filteredLaporan = laporanList.filter((l) => {
    if (filterJenis !== "semua" && l.jenis_laporan !== filterJenis) return false;
    if (filterBulan !== 0 && Number(l.bulan) !== filterBulan) return false;
    if (filterStatus !== "semua" && l.status !== filterStatus) return false;
    return true;
  });

  const stats = {
    total: laporanList.length,
    menunggu: laporanList.filter((l) =>
      activeRole === "koordinator"
        ? l.status === "menunggu_koordinator"
        : activeRole === "superadmin"
        ? ["menunggu_koordinator", "menunggu_kabid"].includes(l.status)
        : ["penyuluh", "penyuluh_staf"].includes(activeRole)
        ? ["menunggu_koordinator", "menunggu_kabid", "revisi_koordinator", "revisi_kabid"].includes(l.status)
        : l.status === "menunggu_kabid"
    ).length,
    sah: laporanList.filter((l) => l.status === "disetujui_final").length,
  };
  const quickPrintSkp = async (lap) => {
    const { data: itemsData } = await supabase
      .from("laporan_items")
      .select("*")
      .eq("laporan_id", lap.id)
      .order("urutan", { ascending: true });
    const penyuluh = profiles.find((p) => p.id === lap.penyuluh_id);
    const koordinator = profiles.find((p) => p.id === lap.koordinator_id);
    const kabid =
      profiles.find((p) => p.id === lap.kabid_id) ||
      profiles.find((p) => p.role === "kabid" || p.role === "superadmin");
    await generateSkpPdf({
      laporan: lap,
      items: (itemsData || []).map((x) => x.data_json),
      penyuluh,
      koordinator,
      kabid,
    });
  };

  const handleDeleteSingleLaporan = async (lap) => {
    const jSchema = JENIS_LAPORAN_MAP[lap.jenis_laporan];
    const ok = window.confirm(
      `Yakin ingin menghapus laporan "${jSchema?.label || lap.jenis_laporan}" Kecamatan ${lap.kecamatan}? Tindakan ini tidak bisa dibatalkan.`
    );
    if (!ok) return;

    try {
      await supabase.from("laporan_items").delete().eq("laporan_id", lap.id);
      const { error } = await supabase.from("laporan_bulanan").delete().eq("id", lap.id);
      if (error) throw error;
      toast.success("Laporan berhasil dihapus!");
      loadAllData(session.user.id);
    } catch (err) {
      toast.error("Gagal menghapus laporan: " + err.message);
    }
  };

  const handleResetAllLaporan = async () => {
    if (!laporanList.length) return toast.info("Daftar laporan sudah kosong.");
    const ketik = window.prompt(
      `PERINGATAN KERAS!\nAnda akan menghapus SEMUA (${laporanList.length}) laporan yang masuk (akun pengguna & kop surat tetap aman).\n\nKetik kata RESET untuk melanjutkan:`
    );
    if (ketik !== "RESET") {
      if (ketik !== null) toast.error("Reset dibatalkan karena kata konfirmasi tidak sesuai.");
      return;
    }

    try {
      const allIds = laporanList.map((l) => l.id);
      await supabase.from("laporan_items").delete().in("laporan_id", allIds);
      const { error } = await supabase.from("laporan_bulanan").delete().in("id", allIds);
      if (error) throw error;
      toast.success("Seluruh data laporan berhasil di-reset menjadi 0!");
      loadAllData(session.user.id);
    } catch (err) {
      toast.error("Gagal me-reset laporan: " + err.message);
    }
  };
  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="top-0 sm:sticky z-30 border-b border-slate-200 bg-white/95 px-4 py-3 shadow-2xs backdrop-blur-md sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/logo-pena-pds.png"
              alt="Logo PENA PDS Kabupaten Pasaman"
              className="h-12 w-12 rounded-2xl border border-slate-200 bg-white object-contain p-0.5 shadow-xs"
            />
            <div>
              <h1 className="text-base font-extrabold leading-tight text-slate-900">
                PENA PDS PASAMAN
              </h1>
              <p className="text-xs text-slate-600">
                {effectiveProfile.nama_lengkap} ·{" "}
                <span className="rounded-md bg-sky-50 px-2 py-0.5 font-semibold capitalize text-[#0369A1]">
                  {effectiveProfile.role.replace("_", " ")}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSuperAdmin && (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-2.5 py-1.5 text-xs">
                <Shield className="h-3.5 w-3.5 shrink-0 text-[#0369A1]" />
                <span className="font-semibold text-slate-700">Lihat sebagai:</span>
                <select
                  value={impersonateUserId}
                  onChange={(e) => setImpersonateUserId(e.target.value)}
                  className="max-w-[200px] truncate bg-transparent font-bold text-[#0369A1] focus:outline-none"
                >
                  <option value="self">Akun Saya (Super Admin Full)</option>
                  {profiles
                    .filter((p) => p.id !== profile.id && p.aktif !== false)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nama_lengkap} ({p.role.replace("_", " ").toUpperCase()})
                      </option>
                    ))}
                </select>
              </div>
            )}

            {["kabid", "superadmin"].includes(activeRole) && (
              <button
                onClick={() => setTtdOpen(true)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                  effectiveProfile.ttd_url
                    ? "border-sky-300 bg-sky-50 text-[#0369A1] hover:bg-sky-100"
                    : "border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100"
                }`}
              >
                <PenTool className="h-3.5 w-3.5" />
                {effectiveProfile.ttd_url ? "TTD Elektronik Aktif" : "Atur Tanda Tangan"}
              </button>
            )}

            <NotificationBell
              profile={effectiveProfile}
              activeRole={activeRole}
              profiles={profiles}
              laporanList={laporanList}
              onOpenLaporan={(lap) => {
                setSelectedLaporan(lap);
                setModalOpen(true);
              }}
              onOpenUsersTab={() => setTab("users")}
              onRealtimeUpdate={() => loadAllData(session.user.id)}
            />

            <button
              onClick={() => setMyProfileOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <UserCog className="h-3.5 w-3.5 text-[#0284C7]" /> Profil &amp; Sandi
            </button>

            <button
              onClick={() => {
                supabase.auth.signOut();
                toast.info("Berhasil keluar");
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" /> Keluar
            </button>
          </div>
        </div>
      </header>

      {(!isOnline || offlineQueue.length > 0) && (
        <div className={`border-b px-4 py-2.5 text-xs sm:px-8 ${
          !isOnline ? "border-rose-300 bg-rose-50 text-rose-950" : "border-sky-300 bg-sky-50 text-sky-950"
        }`}>
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <WifiOff className={`h-4 w-4 shrink-0 ${!isOnline ? "text-rose-600" : "text-[#0369A1]"}`} />
              <p className="font-semibold">
                {!isOnline
                  ? `Mode Offline Aktif (Tidak Ada Sinyal) • ${offlineQueue.length} laporan tersimpan aman di memori HP.`
                  : `Sinyal Terhubung • Ada ${offlineQueue.length} laporan offline siap dikirim ke server.`}
              </p>
            </div>
            {isOnline && offlineQueue.length > 0 && (
              <button
                type="button"
                disabled={syncingOffline}
                onClick={() => syncOfflineReports(session.user.id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0369A1] px-3 py-1 text-[11px] font-extrabold text-white hover:bg-[#0284C7] disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncingOffline ? "animate-spin" : ""}`} />
                {syncingOffline ? "Mengirim..." : "Kirim Sekarang"}
              </button>
            )}
          </div>
        </div>
      )}

      {isSuperAdmin && targetUser && (
        <div className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-950 sm:px-8">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">
              Anda sedang bertindak sebagai{" "}
              <b>
                {targetUser.nama_lengkap} (NIP. {targetUser.nip || "-"} — {targetUser.jabatan || targetUser.role.toUpperCase()})
              </b>
              .
            </p>
            <button
              type="button"
              onClick={() => setImpersonateUserId("self")}
              className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-extrabold text-slate-950 hover:bg-amber-400"
            >
              Kembali ke Akun Super Admin
            </button>
          </div>
        </div>
      )}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8">
            {["penyuluh", "penyuluh_staf", "superadmin"].includes(activeRole) && tab === "laporan" && (
              <button
                onClick={() => {
                  setSelectedLaporan(null);
                  setModalOpen(true);
                }}
                className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0369A1] px-4 py-2.5 text-base sm:w-auto sm:text-[15px] font-bold text-white shadow-sm hover:bg-[#0284C7]"
              >
                <PlusCircle className="h-4 w-4" /> Buat Laporan
              </button>
            )}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setTab("laporan")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-[13px] font-bold transition-colors ${
                tab === "laporan" ? "bg-[#0F172A] text-white shadow-xs" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              <FileText className="h-4 w-4" /> Daftar Laporan Bulanan
            </button>
            {["kabid", "superadmin"].includes(profile.role) && (
              <button
                onClick={() => setTab("users")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-[13px] font-bold transition-colors ${
                  tab === "users" ? "bg-[#0F172A] text-white shadow-xs" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Users className="h-4 w-4" /> Kelola Akun Penyuluh, Staf &amp; Koordinator
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSuperAdmin && tab === "laporan" && laporanList.length > 0 && (
              <button
                type="button"
                onClick={handleResetAllLaporan}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-[13px] font-bold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-4 w-4" /> Reset Semua Laporan
              </button>
            )}

          </div>
        </div>
        <div className="mb-5 rounded-2xl border border-slate-200 border-l-4 border-l-[#0369A1] bg-white px-4 py-3.5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#0284C7]" />
              <span className="text-[13px] font-bold text-[#0369A1]">
                Panduan Singkat Penggunaan PENA PDS Pasaman
              </span>
              <span className="hidden rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#0369A1] sm:inline-block">
                8 Jenis Laporan
              </span>
            </div>

            <button
              type="button"
              onClick={toggleGuide}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              {showGuide ? (
                <>
                  Tutup Panduan <ChevronUp className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  Lihat Panduan <ChevronDown className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>

          {showGuide && (
            <div className="mt-3.5 grid gap-2.5 border-t border-slate-100 pt-3.5 sm:grid-cols-4">
              <div className="flex items-start gap-2.5 rounded-2xl border border-slate-100 bg-[#F8FAFC] p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0369A1] text-xs font-bold text-white">1</span>
                <div>
                  <p className="text-xs font-bold text-slate-900">Pilih Jenis Laporan</p>
                  <p className="mt-0.5 text-[11px] text-slate-600">Klik Buat Laporan &amp; pilih 1 dari 8 jenis laporan bulanan.</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-2xl border border-slate-100 bg-[#F8FAFC] p-3">
                <FileSpreadsheet className="mt-0.5 h-5 w-5 shrink-0 text-[#0284C7]" />
                <div>
                  <p className="text-xs font-bold text-slate-900">Isi / Import Excel</p>
                  <p className="mt-0.5 text-[11px] text-slate-600">Ketik langsung atau unggah Template Excel resmi bulan ini.</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-2xl border border-slate-100 bg-[#F8FAFC] p-3">
                <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0369A1]" />
                <div>
                  <p className="text-xs font-bold text-slate-900">Verifikasi Berjenjang</p>
                  <p className="mt-0.5 text-[11px] text-slate-600">Diperiksa Koordinator lalu disahkan &amp; TTD Kepala Bidang.</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-2xl border border-slate-100 bg-[#F8FAFC] p-3">
                <Printer className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
                <div>
                  <p className="text-xs font-bold text-slate-900">Cetak Bukti SKP</p>
                  <p className="mt-0.5 text-[11px] text-slate-600">Unduh PDF SKP bertanda tangan &amp; QR Code sah.</p>
                </div>
              </div>
            </div>
          )}
        </div>
        {dataLoading ? (
          <div className="mb-6 grid grid-cols-3 gap-2 sm:gap-3">
            {[1, 2, 3].map((sk) => (
              <div key={sk} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-2.5 sm:p-4 shadow-2xs">
                <div className="space-y-2">
                  <div className="h-3.5 w-32 animate-pulse rounded-md bg-slate-200" />
                  <div className="h-7 w-16 animate-pulse rounded-lg bg-slate-200" />
                </div>
                <div className="h-11 w-11 animate-pulse rounded-2xl bg-slate-100" />
              </div>
            ))}
          </div>
        ) : (
          <div className="mb-6 grid grid-cols-3 gap-2 sm:gap-3">
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-2.5 sm:p-4 shadow-2xs">
              <div>
                <p className="text-[13px] font-medium text-slate-600">Total Laporan Terdata</p>
                <p className="mt-1 tabular-nums text-2xl font-extrabold text-slate-900">{stats.total}</p>
              </div>
              <div className="hidden h-11 w-11 items-center justify-center rounded-2xl sm:flex bg-sky-50 text-[#0369A1]">
                <FileText className="h-5 w-5" />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-2xl border border-amber-200 bg-white p-2.5 sm:p-4 shadow-2xs">
              <div>
                <p className="text-[13px] font-medium text-amber-800">
                  {["penyuluh", "penyuluh_staf"].includes(activeRole) ? "Status Berjalan" : "Menunggu Verifikasi"}
                </p>
                <p className="mt-1 tabular-nums text-2xl font-extrabold text-amber-600">{stats.menunggu}</p>
              </div>
              <div className="hidden h-11 w-11 items-center justify-center rounded-2xl sm:flex bg-amber-50 text-amber-500">
                <Clock className="h-5 w-5" />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-2xl border border-sky-200 bg-white p-2.5 sm:p-4 shadow-2xs">
              <div>
                <p className="text-[13px] font-medium text-[#0369A1]">Sah &amp; Siap Bukti SKP</p>
                <p className="mt-1 tabular-nums text-2xl font-extrabold text-[#0369A1]">{stats.sah}</p>
              </div>
              <div className="hidden h-11 w-11 items-center justify-center rounded-2xl sm:flex bg-sky-50 text-[#0284C7]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
            </div>
          </div>
        )}

        {tab === "users" && ["kabid", "superadmin"].includes(profile.role) ? (
          <AdminUsersPanel currentProfile={effectiveProfile} profiles={profiles} onReload={() => loadAllData(session.user.id)} />
        ) : (
          <>
            {["kabid", "staf_bidang", "penyuluh_staf", "superadmin"].includes(activeRole) && (
              <RekapKabupatenBar
                laporanList={laporanList}
                kabid={effectiveProfile}
                onReload={() => loadAllData(session.user.id)}
                onOpenTtd={() => setTtdOpen(true)}
              />
            )}
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs">
                <select
                  value={filterJenis}
                  onChange={(e) => setFilterJenis(e.target.value)}
                  className="h-10 min-w-[210px] flex-1 rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 text-[13px] font-semibold text-slate-800"
                >
                  <option value="semua">Semua Jenis Laporan</option>
                  {Object.values(JENIS_LAPORAN_MAP).map((j) => (
                    <option key={j.kode} value={j.kode}>{j.label}</option>
                  ))}
                </select>

                <select
                  value={filterBulan}
                  onChange={(e) => setFilterBulan(Number(e.target.value))}
                  className="h-10 rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 text-[13px] font-semibold text-slate-700"
                >
                  <option value={0}>Semua Bulan</option>
                  {NAMA_BULAN.map((b) => (
                    <option key={b.value} value={b.value}>{b.label}</option>
                  ))}
                </select>

                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="h-10 rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 text-[13px] font-semibold text-slate-700"
                >
                  <option value="semua">Semua Status Verifikasi</option>
                  {Object.entries(STATUS_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                  ))}
                </select>
              </div>
              {!filteredLaporan.length ? (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-white py-14 text-center">
                  <p className="text-[13px] font-semibold text-slate-600">
                    Belum ada laporan bulanan yang sesuai dengan filter pilihan Anda.
                  </p>
                  {(filterJenis !== "semua" || filterBulan !== 0 || filterStatus !== "semua") && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilterJenis("semua");
                        setFilterBulan(0);
                        setFilterStatus("semua");
                      }}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#0369A1] px-4 py-2 text-xs font-bold text-white shadow-2xs hover:bg-[#0284C7]"
                    >
                      Tampilkan Semua Laporan
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredLaporan.map((lap) => {
                    const jSchema = JENIS_LAPORAN_MAP[lap.jenis_laporan];
                    const bln = NAMA_BULAN.find((b) => b.value === Number(lap.bulan))?.label || lap.bulan;
                    const penyuluh = profiles.find((p) => p.id === lap.penyuluh_id);
                    const st = STATUS_LABELS[lap.status] || STATUS_LABELS.draft;

                    return (
                      <div
                        key={lap.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition-all hover:border-[#0284C7] hover:shadow-sm"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-bold text-slate-900">
                              {jSchema?.label || lap.jenis_laporan}
                            </h3>
                            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${st.badge}`}>
                              {st.label}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">
                            Periode: <b>{bln} {lap.tahun}</b> · Kecamatan: <b>{lap.kecamatan}</b> · Penyuluh:{" "}
                            <b>{penyuluh?.nama_lengkap || "-"}</b>
                          </p>
                          {lap.nomor_dokumen_skp && (
                            <p className="tabular-nums text-[11px] font-bold text-[#0369A1]">
                              No. SKP: {lap.nomor_dokumen_skp}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {lap.status === "disetujui_final" && (
                            <button
                              onClick={() => quickPrintSkp(lap)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0369A1] px-3.5 py-2 text-xs font-bold text-white shadow-2xs hover:bg-[#0284C7]"
                            >
                              <FileDown className="h-3.5 w-3.5" /> PDF SKP
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setSelectedLaporan(lap);
                              setModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
                          >
                            {lap.status === "disetujui_final" ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5 text-[#0369A1]" /> Lihat Detail
                              </>
                            ) : (
                              <>
                                <Clock className="h-3.5 w-3.5 text-amber-500" /> Lanjutkan
                              </>
                            )}
                          </button>
                          {isSuperAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDeleteSingleLaporan(lap)}
                              title="Hapus laporan ini (Super Admin)"
                              className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Hapus
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        <footer className="mt-10 border-t border-slate-200 pt-5 text-center text-xs text-slate-500">
          <p className="font-bold text-slate-700">© 2026 Bidang Peningkatan Daya Saing (PDS)</p>
          <p>Dinas Perikanan dan Pangan Kabupaten Pasaman</p>
        </footer>
      </main>

      <SignaturePadModal
        open={ttdOpen}
        onClose={() => setTtdOpen(false)}
        userId={effectiveProfile.id}
        title={`Tanda Tangan Elektronik (${effectiveProfile.nama_lengkap})`}
        onSaved={(url) => {
          if (targetUser) {
            setProfiles((prev) => prev.map((p) => (p.id === targetUser.id ? { ...p, ttd_url: url } : p)));
          } else {
            setProfile((prev) => ({ ...prev, ttd_url: url }));
          }
        }}
      />

      <MyProfileModal
        open={myProfileOpen}
        onClose={() => setMyProfileOpen(false)}
        profile={effectiveProfile}
        onUpdated={() => loadAllData(session.user.id)}
      />

      <LaporanFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        profile={effectiveProfile}
        profiles={profiles}
        existingLaporan={selectedLaporan}
        onSaved={() => {
          setOfflineQueue(getOfflineQueue());
          loadAllData(session.user.id);
        }}
        onOpenTtd={() => setTtdOpen(true)}
      />

      <AppUpdateBanner />
    </div>
  );
}
