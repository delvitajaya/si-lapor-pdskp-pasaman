import { useEffect, useState } from "react";
import { UserPlus, Users, Loader2, CheckCircle2, MapPin, UserCog, Save } from "lucide-react";
import { toast } from "sonner";
import { createProvisionClient, supabase } from "../lib/supabase";
import { KECAMATAN_PASAMAN } from "../lib/formSchemas";

export default function AdminUsersPanel({ currentProfile, profiles, onReload }) {
  const [myNama, setMyNama] = useState(currentProfile?.nama_lengkap || "");
  const [myNip, setMyNip] = useState(currentProfile?.nip || "");
  const [myJabatan, setMyJabatan] = useState(currentProfile?.jabatan || "Kabid PDS");
  const [updatingSelf, setUpdatingSelf] = useState(false);

  useEffect(() => {
    if (currentProfile) {
      setMyNama(currentProfile.nama_lengkap || "");
      setMyNip(currentProfile.nip || "");
      setMyJabatan(currentProfile.jabatan || "Kabid PDS");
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

  const koordinators = profiles.filter((p) => p.role === "koordinator");

  const handleUpdateSelf = async (e) => {
    e.preventDefault();
    if (!myNama.trim()) {
      toast.error("Nama lengkap pejabat wajib diisi");
      return;
    }
    setUpdatingSelf(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          nama_lengkap: myNama.trim(),
          nip: myNip.trim(),
          jabatan: myJabatan || "Kabid PDS",
        })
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
    if (!kecamatan.length) {
      toast.error("Pilih minimal 1 kecamatan binaan");
      return;
    }
    setSaving(true);
    try {
      const tempClient = createProvisionClient();
      const { data: authData, error: authErr } = await tempClient.auth.signUp({
        email: email.trim(),
        password,
      });
      if (authErr) throw authErr;
      if (!authData?.user?.id) throw new Error("Gagal membuat user auth");

      const { error: profErr } = await supabase.from("profiles").insert({
        id: authData.user.id,
        nama_lengkap: nama.trim(),
        nip: nip.trim(),
        jabatan: jabatan.trim(),
        role,
        kecamatan_binaan: kecamatan,
        koordinator_id: role === "penyuluh" && koordinatorId ? koordinatorId : null,
        aktif: true,
      });
      if (profErr) throw profErr;

      toast.success(`Akun ${role.toUpperCase()} atas nama ${nama} berhasil dibuat!`);
      setNama("");
      setNip("");
      setEmail("");
      setPassword("");
      onReload();
    } catch (err) {
      toast.error("Gagal membuat akun: " + (err.message || "Periksa pengaturan Confirm Email di Supabase"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-xs">
        <div className="flex items-center gap-2 border-b border-emerald-200/80 pb-3">
          <UserCog className="h-5 w-5 text-emerald-700" />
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
            <label className="text-xs font-bold text-slate-700">Status Jabatan di PDF SKP</label>
            <select
              value={myJabatan}
              onChange={(e) => setMyJabatan(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-extrabold text-slate-900"
            >
              <option value="Kabid PDS">Kabid PDS</option>
              <option value="Plt. Kabid PDS">Plt. Kabid PDS</option>
              <option value="Plh. Kabid PDS">Plh. Kabid PDS</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Nama Lengkap &amp; Gelar</label>
            <input
              required
              placeholder="Contoh: SAHLAN SIREGAR, S.Pi"
              value={myNama}
              onChange={(e) => setMyNama(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">NIP Pejabat</label>
            <input
              placeholder="198404042010011018"
              value={myNip}
              onChange={(e) => setMyNip(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm"
            />
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={updatingSelf}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-700 px-5 text-xs font-extrabold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {updatingSelf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {updatingSelf ? "Menyimpan..." : "Simpan Pilihan Pejabat Penandatangan"}
            </button>
          </div>
        </form>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2 border-b pb-3">
          <UserPlus className="h-5 w-5 text-emerald-700" />
          <h2 className="text-base font-extrabold text-slate-900">
            Tambah Akun Koordinator / Penyuluh Perikanan
          </h2>
        </div>

        <form onSubmit={handleCreateUser} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-bold text-slate-600">Nama Lengkap &amp; Gelar</label>
            <input
              required
              placeholder="Contoh: Budi Santoso, S.Pi"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600">NIP</label>
            <input
              placeholder="198501012010011001"
              value={nip}
              onChange={(e) => setNip(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-mono"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600">Peran / Tingkatan Validasi</label>
            <select
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
                setJabatan(e.target.value === "koordinator" ? "Koordinator Penyuluh Perikanan" : "Penyuluh Perikanan");
              }}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold"
            >
              <option value="penyuluh">1. Penyuluh Perikanan (Input Laporan)</option>
              <option value="koordinator">2. Koordinator Penyuluh (Verifikasi Tahap 1)</option>
              <option value="kabid">3. Kepala Bidang / Admin (Validasi Final SKP)</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600">Jabatan di Kop / TTD SKP</label>
            <input
              required
              value={jabatan}
              onChange={(e) => setJabatan(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          {role === "penyuluh" && (
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-slate-600">
                Koordinator Penyuluh Atasan Langsung (Wajib Dipilih untuk Penyuluh)
              </label>
              <select
                required
                value={koordinatorId}
                onChange={(e) => setKoordinatorId(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-amber-300 bg-amber-50/50 px-3 text-sm font-semibold"
              >
                <option value="">-- Pilih Koordinator Penyuluh --</option>
                {koordinators.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama_lengkap} ({(k.kecamatan_binaan || []).join(", ")})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-slate-600">Email Login</label>
            <input
              type="email"
              required
              placeholder="penyuluh@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600">Password Awal (Min. 6 Karakter)</label>
            <input
              type="text"
              required
              minLength={6}
              placeholder="pasaman2026"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-mono"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="text-xs font-bold text-slate-600">Wilayah Kecamatan Binaan</label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {KECAMATAN_PASAMAN.map((kec) => {
                const active = kecamatan.includes(kec);
                return (
                  <button
                    key={kec}
                    type="button"
                    onClick={() => toggleKecamatan(kec)}
                    className={`rounded-full border px-3 py-1 text-xs font-bold transition-colors ${
                      active ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-300 bg-slate-50 text-slate-600"
                    }`}
                  >
                    {kec}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-slate-900 px-5 text-xs font-extrabold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
              {saving ? "Mendaftarkan Akun..." : "Simpan & Aktifkan Akun"}
            </button>
          </div>
        </form>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2 border-b pb-3">
          <Users className="h-5 w-5 text-blue-700" />
          <h3 className="text-base font-extrabold text-slate-900">
            Daftar Pejabat &amp; Penyuluh Terdaftar ({profiles.length})
          </h3>
        </div>

        <div className="mt-3 divide-y">
          {profiles.map((p) => {
            const koor = profiles.find((x) => x.id === p.koordinator_id);
            return (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                <div>
                  <p className="text-sm font-extrabold text-slate-900">{p.nama_lengkap}</p>
                  <p className="text-slate-500">
                    NIP. {p.nip || "-"} · <span className="font-bold uppercase text-emerald-700">{p.role}</span>
                    {koor ? ` · Koordinator: ${koor.nama_lengkap}` : ""}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-600">
                    <MapPin className="h-3 w-3 text-slate-400" /> {(p.kecamatan_binaan || []).join(", ")}
                  </p>
                </div>
                <div>
                  {p.role === "penyuluh" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-1 font-bold text-blue-800">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Akun Penyuluh Aktif
                    </span>
                  ) : p.ttd_url ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 font-bold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" /> TTD Tersimpan
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-100 px-2.5 py-1 font-bold text-amber-800">
                      Belum Set TTD
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
