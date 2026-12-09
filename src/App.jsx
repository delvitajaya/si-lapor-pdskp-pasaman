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
  Fish,
  UserCog,
  Shield,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "./lib/supabase";
import { JENIS_LAPORAN_MAP, NAMA_BULAN, STATUS_LABELS } from "./lib/formSchemas";
import { generateSkpPdf } from "./lib/pdfSkpGenerator";
import LoginPage from "./pages/LoginPage";
import SignaturePadModal from "./components/SignaturePadModal";
import AdminUsersPanel from "./components/AdminUsersPanel";
import LaporanFormModal from "./components/LaporanFormModal";
import RekapKabupatenBar from "./components/RekapKabupatenBar";
import MyProfileModal from "./components/MyProfileModal";

export default function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [laporanList, setLaporanList] = useState([]);
  const [tab, setTab] = useState("laporan");
  const [simRole, setSimRole] = useState("superadmin");
  const [filterBulan, setFilterBulan] = useState(0);
  const [filterStatus, setFilterStatus] = useState("semua");
  const [ttdOpen, setTtdOpen] = useState(false);
  const [myProfileOpen, setMyProfileOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedLaporan, setSelectedLaporan] = useState(null);

  const loadAllData = async (uid) => {
    const [{ data: myProf }, { data: allProf }, { data: lapData }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", uid).single(),
      supabase.from("profiles").select("*").order("nama_lengkap", { ascending: true }),
      supabase.from("laporan_bulanan").select("*").order("updated_at", { ascending: false }),
    ]);
    if (myProf) {
      setProfile(myProf);
      setSimRole(myProf.role);
    }
    setProfiles(allProf || []);
    setLaporanList(lapData || []);
  };
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      if (s?.user?.id) loadAllData(s.user.id).finally(() => setAuthLoading(false));
      else setAuthLoading(false);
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
      <div className="flex min-h-screen items-center justify-center bg-slate-900 text-white">
        <p className="animate-pulse text-sm font-bold">Memuat SI-LAPOR BIDANG PDSPKP Kabupaten Pasaman...</p>
      </div>
    );
  }

  if (!session) {
    return <LoginPage onLoginSuccess={(u) => loadAllData(u.id)} />;
  }

  if (!profile || profile.aktif === false) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
        <div className="max-w-md rounded-2xl border bg-white p-6 text-center shadow-md">
          <AlertCircle className="mx-auto h-10 w-10 text-amber-600" />
          <h2 className="mt-3 text-lg font-extrabold text-slate-900">
            {profile?.aktif === false ? "Akun Belum Diaktifkan / Nonaktif" : "Profil Akun Belum Terdaftar"}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            {profile?.aktif === false
              ? "Akun Anda sedang menunggu persetujuan aktivasi atau telah dinonaktifkan oleh Admin BIDANG PDSPKP Kabupaten Pasaman."
              : `User ID Anda: ${session.user.id}. Hubungi Admin BIDANG PDSPKP Kabupaten Pasaman untuk mengaktifkan peran Anda.`}
          </p>
          <button
            onClick={() => supabase.auth.signOut()}
            className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
          >
            Keluar
          </button>
        </div>
      </div>
    );
  }

  const isSuperAdmin = profile.role === "superadmin";
  const activeRole = isSuperAdmin ? simRole : profile.role;
  const effectiveProfile = { ...profile, role: activeRole };

  const filteredLaporan = laporanList.filter((l) => {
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
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-md sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-xs">
              <Fish className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-base font-extrabold leading-tight text-slate-900">
                SI-LAPOR BIDANG PDSPKP Kabupaten Pasaman
              </h1>
              <p className="text-xs text-slate-500">
                {profile.nama_lengkap} ·{" "}
                <span className="font-extrabold uppercase text-emerald-700">{profile.role}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSuperAdmin && (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-purple-300 bg-purple-50 px-2.5 py-1.5 text-xs">
                <Shield className="h-3.5 w-3.5 text-purple-700" />
                <span className="font-bold text-purple-900">Mode:</span>
                <select
                  value={simRole}
                  onChange={(e) => setSimRole(e.target.value)}
                  className="bg-transparent font-extrabold text-purple-900 focus:outline-none"
                >
                  <option value="superadmin">Semua Peran (Full)</option>
                  <option value="penyuluh">1. Penyuluh</option>
                  <option value="koordinator">2. Koordinator</option>
                  <option value="kabid">3. Kabid</option>
                </select>
              </div>
            )}

            {["kabid", "staf_bidang", "superadmin"].includes(activeRole) && (
              <button
                onClick={() => setTtdOpen(true)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold transition-colors ${
                  profile.ttd_url
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    : "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                }`}
              >
                <PenTool className="h-3.5 w-3.5" />
                {profile.ttd_url ? "TTD Elektronik Aktif" : "Atur Tanda Tangan"}
              </button>
            )}

            <button
              onClick={() => setMyProfileOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              <UserCog className="h-3.5 w-3.5 text-blue-700" /> Profil &amp; Sandi
            </button>

            <button
              onClick={() => {
                supabase.auth.signOut();
                toast.info("Berhasil keluar");
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" /> Keluar
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8">
        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <p className="text-xs font-bold uppercase text-slate-500">Total Laporan Terdata</p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-slate-900">{stats.total}</p>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 shadow-2xs">
            <p className="text-xs font-bold uppercase text-amber-800">
              {activeRole === "penyuluh" ? "Status Berjalan" : "Menunggu Verifikasi Anda"}
            </p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-amber-900">{stats.menunggu}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-2xs">
            <p className="text-xs font-bold uppercase text-emerald-800">Sah &amp; Siap Bukti SKP</p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-emerald-900">{stats.sah}</p>
          </div>
        </div>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <button
              onClick={() => setTab("laporan")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold transition-colors ${
                tab === "laporan" ? "bg-slate-900 text-white" : "border border-slate-300 bg-white text-slate-700"
              }`}
            >
              <FileText className="h-4 w-4" /> Daftar Laporan Bulanan
            </button>
            {["kabid", "superadmin"].includes(profile.role) && (
              <button
                onClick={() => setTab("users")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold transition-colors ${
                  tab === "users" ? "bg-slate-900 text-white" : "border border-slate-300 bg-white text-slate-700"
                }`}
              >
                <Users className="h-4 w-4" /> Kelola Akun Penyuluh &amp; Koordinator
              </button>
            )}
          </div>

          {["penyuluh", "superadmin"].includes(activeRole) && tab === "laporan" && (
            <button
              onClick={() => {
                setSelectedLaporan(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-800"
            >
              <PlusCircle className="h-4 w-4" /> Buat Laporan Bulanan Baru
            </button>
          )}
        </div>
        {tab === "users" && ["kabid", "superadmin"].includes(profile.role) ? (
          <AdminUsersPanel currentProfile={profile} profiles={profiles} onReload={() => loadAllData(session.user.id)} />
        ) : (
          <>
            {["kabid", "superadmin"].includes(activeRole) && (
              <RekapKabupatenBar
                laporanList={laporanList}
                kabid={profile}
                onReload={() => loadAllData(session.user.id)}
                onOpenTtd={() => setTtdOpen(true)}
              />
            )}
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-3">
                <select
                  value={filterBulan}
                  onChange={(e) => setFilterBulan(Number(e.target.value))}
                  className="h-9 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold"
                >
                  <option value={0}>Semua Bulan</option>
                  {NAMA_BULAN.map((b) => (
                    <option key={b.value} value={b.value}>{b.label}</option>
                  ))}
                </select>

                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="h-9 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold"
                >
                  <option value="semua">Semua Status Verifikasi</option>
                  {Object.entries(STATUS_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                  ))}
                </select>
              </div>
              {!filteredLaporan.length ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center text-xs text-slate-500">
                  Belum ada laporan bulanan pada filter ini.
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
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition-shadow hover:shadow-sm"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-extrabold text-slate-900">
                              {jSchema?.label || lap.jenis_laporan}
                            </h3>
                            <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${st.badge}`}>
                              {st.label}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">
                            Periode: <b>{bln} {lap.tahun}</b> · Kecamatan: <b>{lap.kecamatan}</b> · Penyuluh:{" "}
                            <b>{penyuluh?.nama_lengkap || "-"}</b>
                          </p>
                          {lap.nomor_dokumen_skp && (
                            <p className="font-mono text-[11px] font-bold text-emerald-700">
                              No. SKP: {lap.nomor_dokumen_skp}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {lap.status === "disetujui_final" && (
                            <button
                              onClick={() => quickPrintSkp(lap)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-extrabold text-white hover:bg-emerald-800"
                            >
                              <FileDown className="h-3.5 w-3.5" /> PDF SKP
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setSelectedLaporan(lap);
                              setModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-extrabold text-slate-800 hover:bg-slate-100"
                          >
                            {lap.status === "disetujui_final" ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" /> Lihat Detail
                              </>
                            ) : (
                              <>
                                <Clock className="h-3.5 w-3.5 text-amber-600" /> Buka &amp; Proses
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </main>

      <SignaturePadModal
        open={ttdOpen}
        onClose={() => setTtdOpen(false)}
        userId={profile.id}
        title={`Tanda Tangan Elektronik (${profile.nama_lengkap})`}
        onSaved={(url) => setProfile((prev) => ({ ...prev, ttd_url: url }))}
      />

      <MyProfileModal
        open={myProfileOpen}
        onClose={() => setMyProfileOpen(false)}
        profile={profile}
        onUpdated={() => loadAllData(session.user.id)}
      />

      <LaporanFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        profile={effectiveProfile}
        profiles={profiles}
        existingLaporan={selectedLaporan}
        onSaved={() => loadAllData(session.user.id)}
        onOpenTtd={() => setTtdOpen(true)}
      />
    </div>
  );
}
