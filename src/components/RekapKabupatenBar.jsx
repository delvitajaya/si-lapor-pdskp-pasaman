import { useState } from "react";
import { FileSpreadsheet, FileDown, CheckCheck, Loader2, Building2 } from "lucide-react";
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

  // Nilai negatif = triwulan (khusus pengolahan ikan)
  const triwulan = jenis === "pengolahan_ikan" && bulan < 0 ? -bulan : 0;

  const pendingKabidList = laporanList.filter(
    (l) => l.status === "menunggu_kabid" || l.status === "menunggu_koordinator"
  );

  const handleBulkApproveKabid = async () => {
    if (!pendingKabidList.length) return;
    if (!kabid?.ttd_url) {
      toast.error("Anda belum mengatur Tanda Tangan Digital Kepala Bidang. Silakan buat TTD terlebih dahulu!");
      onOpenTtd();
      return;
    }
    setLoading(true);
    try {
      const nowIso = new Date().toISOString();
      for (const lap of pendingKabidList) {
        const nomorSkp = `SKP-PDSPKP/${lap.tahun}/${String(lap.bulan).padStart(2, "0")}/${lap.id.slice(0, 6).toUpperCase()}`;
        const { error } = await supabase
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
        if (error) throw error;
      }
      toast.success(`VALIDASI MASSAL BERHASIL! ${pendingKabidList.length} laporan kecamatan resmi disahkan & bertanda tangan.`);
      onReload();
    } catch (err) {
      toast.error("Gagal validasi massal: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleExportRekap = async (format) => {
    setLoading(true);
    try {
      const matching = laporanList.filter((l) => {
        if (l.jenis_laporan !== jenis) return false;
        const b = Number(l.bulan);
        if (triwulan ? Math.ceil(b / 3) !== triwulan : b !== bulan) return false;
        if (Number(l.tahun) !== Number(tahun)) return false;
        if (hanyaSah && l.status !== "disetujui_final") return false;
        return true;
      });

      if (!matching.length) {
        toast.error(
          hanyaSah
            ? "Belum ada laporan berstatus SAH (Disetujui Kabid) pada jenis & bulan ini. Hilangkan centang 'Hanya yang sudah SAH' jika ingin merekap semua."
            : "Belum ada laporan masuk untuk jenis & periode bulan ini."
        );
        setLoading(false);
        return;
      }

      const ids = matching.map((m) => m.id);
      const { data: itemsData, error } = await supabase
        .from("laporan_items")
        .select("*")
        .in("laporan_id", ids)
        .order("urutan", { ascending: true });
      if (error) throw error;

      const allItemsMap = {};
      (itemsData || []).forEach((it) => {
        if (!allItemsMap[it.laporan_id]) allItemsMap[it.laporan_id] = [];
        allItemsMap[it.laporan_id].push(it.data_json);
      });

      await generateRekapKabupaten({
        jenisLaporan: jenis,
        bulan,
        triwulan,
        tahun,
        laporanList: matching,
        allItemsMap,
        kabid,
        format,
      });
      toast.success(`Rekap Kabupaten (${matching.length} kecamatan) berhasil diunduh!`);
    } catch (err) {
      toast.error(err.message || "Gagal mencetak rekap kabupaten");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mb-6 space-y-3 rounded-3xl border border-sky-200 bg-gradient-to-r from-sky-50/90 via-white to-slate-50 p-4 shadow-2xs sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0369A1] text-white">
            <Building2 className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              Cetak Rekap Gabungan Se-Kabupaten Pasaman
            </h2>
            <p className="text-[11px] text-slate-600">
              Menggabungkan otomatis seluruh laporan 12 kecamatan menjadi 1 dokumen rekapitulasi resmi.
            </p>
          </div>
        </div>

        {pendingKabidList.length > 0 && ["kabid", "superadmin"].includes(kabid?.role) && (
          <button
            type="button"
            disabled={loading}
            onClick={handleBulkApproveKabid}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-xs hover:bg-amber-400 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCheck className="h-4 w-4" />}
            Validasi &amp; TTD Massal ({pendingKabidList.length} Laporan)
          </button>
        )}
      </div>

      <div className="grid gap-2.5 sm:grid-cols-12">
        <div className="sm:col-span-5">
          <select
            value={jenis}
            onChange={(e) => {
              setJenis(e.target.value);
              if (e.target.value !== "pengolahan_ikan" && bulan < 0) setBulan(new Date().getMonth() + 1);
            }}
            className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-[13px] font-bold text-slate-800 focus:border-[#0284C7] focus:outline-none"
          >
            {Object.values(JENIS_LAPORAN_MAP).map((j) => (
              <option key={j.kode} value={j.kode}>{j.label}</option>
            ))}
          </select>
        </div>

        <div className="flex gap-1.5 sm:col-span-3">
          <select
            value={bulan}
            onChange={(e) => setBulan(Number(e.target.value))}
            className="h-10 flex-1 rounded-xl border border-slate-300 bg-white px-2.5 text-[13px] font-semibold text-slate-800"
          >
            {NAMA_BULAN.map((b) => (
              <option key={b.value} value={b.value}>{b.label}</option>
            ))}
            {jenis === "pengolahan_ikan" &&
              ["I", "II", "III", "IV"].map((r, i) => (
                <option key={r} value={-(i + 1)}>TRIWULAN {r}</option>
              ))}
          </select>
          <input
            type="number"
            value={tahun}
            onChange={(e) => setTahun(Number(e.target.value))}
            className="h-10 w-20 rounded-xl border border-slate-300 bg-white px-2 text-center tabular-nums text-[13px] font-semibold"
          />
        </div>

        <div className="flex flex-wrap gap-2 sm:col-span-4">
          <button
            type="button"
            disabled={loading}
            onClick={() => handleExportRekap("pdf")}
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0369A1] px-3 text-xs font-extrabold text-white shadow-xs hover:bg-[#0284C7] disabled:opacity-50"
          >
            <FileDown className="h-4 w-4" /> Rekap PDF Kabupaten
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => handleExportRekap("excel")}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-3 text-xs font-extrabold text-[#0369A1] hover:bg-sky-100 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4" /> Excel
          </button>
        </div>
      </div>

      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
        <input
          type="checkbox"
          checked={hanyaSah}
          onChange={(e) => setHanyaSah(e.target.checked)}
          className="h-4 w-4 rounded accent-[#0369A1]"
        />
        Hanya gabungkan laporan yang sudah SAH (Disetujui &amp; TTD Kabid)
      </label>
    </div>
  );
}
