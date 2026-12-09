import { useState } from "react";
import { FileDown, FileSpreadsheet, Layers, Loader2, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../lib/supabase";
import { JENIS_LAPORAN_MAP, NAMA_BULAN } from "../lib/formSchemas";
import { generateRekapKabupaten } from "../lib/pdfSkpGenerator";

export default function RekapKabupatenBar({ laporanList, kabid, onReload, onOpenTtd }) {
  const [jenis, setJenis] = useState("pengolahan_ikan");
  const [bulan, setBulan] = useState(new Date().getMonth() + 1);
  const [tahun, setTahun] = useState(new Date().getFullYear());
  const [hanyaSah, setHanyaSah] = useState(true);
  const [loading, setLoading] = useState(false);
  const [massApproving, setMassApproving] = useState(false);

  const pendingKabidList = laporanList.filter((l) => l.status === "menunggu_kabid");

  const handleMassApprove = async () => {
    if (!pendingKabidList.length) {
      toast.info("Tidak ada laporan berstatus 'Menunggu Validasi Kabid' saat ini.");
      return;
    }
    if (!kabid?.ttd_url) {
      toast.error("Anda belum mengatur Tanda Tangan Digital Kepala Bidang. Silakan atur TTD terlebih dahulu!");
      if (onOpenTtd) onOpenTtd();
      return;
    }

    const ok = window.confirm(
      `Sahkan & bubuhkan Tanda Tangan ${kabid.jabatan || "Kabid PDSPKP"} pada ${pendingKabidList.length} laporan yang sudah diverifikasi Koordinator sekaligus?`
    );
    if (!ok) return;

    setMassApproving(true);
    try {
      const nowIso = new Date().toISOString();
      await Promise.all(
        pendingKabidList.map((lap) => {
          const nomorSkp = `SKP-PDSPKP/${lap.tahun}/${String(lap.bulan).padStart(2, "0")}/${lap.id.slice(0, 6).toUpperCase()}`;
          return supabase
            .from("laporan_bulanan")
            .update({
              status: "disetujui_final",
              kabid_id: kabid.id,
              ttd_kabid_url: kabid.ttd_url,
              tgl_validasi_kabid: nowIso,
              nomor_dokumen_skp: nomorSkp,
              catatan_revisi: null,
            })
            .eq("id", lap.id);
        })
      );
      toast.success(`VALIDASI MASSAL BERHASIL! ${pendingKabidList.length} laporan resmi disahkan & siap cetak SKP.`);
      if (onReload) onReload();
    } catch (err) {
      toast.error("Gagal melakukan validasi massal: " + err.message);
    } finally {
      setMassApproving(false);
    }
  };

  const handleExport = async (format) => {
    const matched = laporanList.filter(
      (l) =>
        l.jenis_laporan === jenis &&
        Number(l.bulan) === Number(bulan) &&
        Number(l.tahun) === Number(tahun) &&
        (!hanyaSah || l.status === "disetujui_final")
    );

    if (!matched.length) {
      toast.error(
        hanyaSah
          ? "Belum ada laporan berstatus SAH (Disetujui Kabid) pada bulan & jenis laporan ini."
          : "Belum ada laporan masuk pada bulan & jenis laporan ini."
      );
      return;
    }

    setLoading(true);
    try {
      const ids = matched.map((m) => m.id);
      const { data: itemsData, error } = await supabase
        .from("laporan_items")
        .select("*")
        .in("laporan_id", ids)
        .order("urutan", { ascending: true });
      if (error) throw error;

      const allItemsMap = {};
      (itemsData || []).forEach((row) => {
        if (!allItemsMap[row.laporan_id]) allItemsMap[row.laporan_id] = [];
        allItemsMap[row.laporan_id].push(row.data_json);
      });

      await generateRekapKabupaten({
        jenisLaporan: jenis,
        bulan,
        tahun,
        laporanList: matched,
        allItemsMap,
        kabid,
        format,
      });
      toast.success(`Rekap Se-Kabupaten (${matched.length} kecamatan) berhasil diunduh!`);
    } catch (err) {
      toast.error(err.message || "Gagal membuat rekap kabupaten");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mb-5 space-y-3">
      {pendingKabidList.length > 0 && ["kabid", "superadmin"].includes(kabid?.role) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 shadow-2xs">
          <div>
            <p className="text-xs font-extrabold text-amber-950">
              Ada {pendingKabidList.length} laporan telah diverifikasi Koordinator &amp; siap disahkan!
            </p>
            <p className="text-[11px] text-amber-800">
              Klik tombol di samping untuk mengesahkan &amp; membubuhkan TTD {kabid?.jabatan || "Kabid PDSPKP"} pada semuanya sekaligus.
            </p>
          </div>
          <button
            type="button"
            disabled={massApproving}
            onClick={handleMassApprove}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-50"
          >
            {massApproving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCheck className="h-4 w-4" />}
            {massApproving
              ? "Memproses TTD Massal..."
              : `Validasi & TTD Massal (${pendingKabidList.length} Laporan)`}
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50/80 to-emerald-50/70 p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200/70 pb-2.5">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-blue-700" />
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
              Cetak Rekap Gabungan Se-Kabupaten Pasaman
            </h3>
          </div>
          <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-bold text-slate-700">
            <input
              type="checkbox"
              checked={hanyaSah}
              onChange={(e) => setHanyaSah(e.target.checked)}
              className="rounded accent-emerald-700"
            />
            Hanya yang sudah SAH (TTD Kabid)
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select
            value={jenis}
            onChange={(e) => setJenis(e.target.value)}
            className="h-9 flex-1 min-w-[200px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold"
          >
            {Object.values(JENIS_LAPORAN_MAP).map((j) => (
              <option key={j.kode} value={j.kode}>{j.label}</option>
            ))}
          </select>

          <select
            value={bulan}
            onChange={(e) => setBulan(Number(e.target.value))}
            className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold"
          >
            {NAMA_BULAN.map((b) => (
              <option key={b.value} value={b.value}>{b.label}</option>
            ))}
          </select>

          <input
            type="number"
            value={tahun}
            onChange={(e) => setTahun(Number(e.target.value))}
            className="h-9 w-20 rounded-xl border border-slate-300 bg-white px-2 text-center font-mono text-xs font-bold"
          />

          <button
            type="button"
            disabled={loading}
            onClick={() => handleExport("pdf")}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-extrabold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5 text-emerald-400" />}
            Rekap PDF Kabupaten
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => handleExport("excel")}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-700 px-3.5 text-xs font-extrabold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Rekap Excel
          </button>
        </div>
      </div>
    </div>
  );
}
