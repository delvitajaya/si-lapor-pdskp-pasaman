import { useEffect, useState } from "react";
import { Building2, Save, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../lib/supabase";

export default function KopSuratEditorCard() {
  const [kop, setKop] = useState({
    baris_1: "PEMERINTAH KABUPATEN PASAMAN",
    baris_2: "DINAS PERIKANAN DAN PANGAN",
    baris_3: "BIDANG PENGOLAHAN DAN DAYA SAING PRODUK KELAUTAN DAN PERIKANAN (PDSPKP)",
    alamat: "Jl. Jenderal Sudirman, Lubuk Sikaping, Kabupaten Pasaman, Sumatera Barat 26318",
    kontak: "Email: diskanpangan@pasamankab.go.id | Website: www.pasamankab.go.id",
    logo_url: "",
  });
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  useEffect(() => {
    supabase
      .from("app_settings")
      .select("*")
      .eq("id", 1)
      .single()
      .then(({ data }) => {
        if (data) setKop(data);
      });
  }, []);

  const handleUploadLogo = async (e) => {
    const file = e.target.files?.item(0);
    if (!file) return;
    setUploadingLogo(true);
    try {
      const ext = file.name.split(".").pop() || "png";
      const filePath = `kop-logo-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("ttd-pejabat").upload(filePath, file, { upsert: true });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from("ttd-pejabat").getPublicUrl(filePath);
      setKop((prev) => ({ ...prev, logo_url: pub.publicUrl }));
      toast.success("Logo daerah berhasil diunggah! Klik 'Simpan Kop Surat' untuk menerapkan.");
    } catch (err) {
      toast.error("Gagal mengunggah logo: " + err.message);
    } finally {
      setUploadingLogo(false);
      e.target.value = "";
    }
  };

  const handleSaveKop = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { error } = await supabase
        .from("app_settings")
        .upsert({
          id: 1,
          baris_1: kop.baris_1.trim(),
          baris_2: kop.baris_2.trim(),
          baris_3: kop.baris_3.trim(),
          alamat: kop.alamat.trim(),
          kontak: kop.kontak.trim(),
          logo_url: kop.logo_url || null,
          updated_at: new Date().toISOString(),
        });
      if (error) throw error;
      toast.success("Kop Surat Resmi berhasil diperbarui! Semua PDF SKP berikutnya akan memakai kop ini.");
    } catch (err) {
      toast.error("Gagal menyimpan Kop Surat: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-5 shadow-xs">
      <div className="flex items-center gap-2 border-b border-blue-200/80 pb-3">
        <Building2 className="h-5 w-5 text-blue-700" />
        <div>
          <h2 className="text-base font-extrabold text-slate-900">
            Pengaturan Kop Surat Resmi PDF SKP (Dinamis Sewaktu-waktu)
          </h2>
          <p className="text-xs text-slate-600">
            Ubah nama dinas, bidang, alamat, atau logo di sini jika terjadi penggabungan/pemisahan OPD.
          </p>
        </div>
      </div>

      <form onSubmit={handleSaveKop} className="mt-4 space-y-3 text-xs">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="font-bold text-slate-700">Baris 1 (Pemerintah Daerah)</label>
            <input
              required
              value={kop.baris_1}
              onChange={(e) => setKop({ ...kop, baris_1: e.target.value })}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700">Baris 2 (Nama Dinas / OPD Aktif)</label>
            <input
              required
              value={kop.baris_2}
              onChange={(e) => setKop({ ...kop, baris_2: e.target.value })}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-extrabold"
            />
          </div>
        </div>

        <div>
          <label className="font-bold text-slate-700">Baris 3 (Nama Bidang)</label>
          <input
            value={kop.baris_3}
            onChange={(e) => setKop({ ...kop, baris_3: e.target.value })}
            className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="font-bold text-slate-700">Alamat Kantor</label>
            <input
              value={kop.alamat}
              onChange={(e) => setKop({ ...kop, alamat: e.target.value })}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700">Email / Telepon / Website</label>
            <input
              value={kop.kontak}
              onChange={(e) => setKop({ ...kop, kontak: e.target.value })}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3">
          <div className="flex items-center gap-3">
            {kop.logo_url ? (
              <img src={kop.logo_url} alt="Logo Kop" className="h-12 w-10 object-contain" />
            ) : (
              <div className="flex h-12 w-10 items-center justify-center rounded-lg bg-slate-100 text-[10px] font-bold text-slate-400">
                LOGO
              </div>
            )}
            <div>
              <p className="font-extrabold text-slate-800">Logo Kabupaten Pasaman (PNG Transparan)</p>
              <p className="text-[11px] text-slate-500">Opsional — muncul di sisi kiri Kop Surat PDF resmi.</p>
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-blue-300 bg-blue-50 px-3.5 py-2 font-extrabold text-blue-800 hover:bg-blue-100">
            <Upload className="h-3.5 w-3.5" />
            {uploadingLogo ? "Mengunggah..." : "Unggah Logo (.png)"}
            <input type="file" accept="image/png,image/jpeg" onChange={handleUploadLogo} className="hidden" />
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-700 px-5 text-xs font-extrabold text-white hover:bg-blue-800 disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? "Menyimpan Kop..." : "Simpan Pengaturan Kop Surat"}
        </button>
      </form>
    </div>
  );
}
