import { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { Plus, Trash2, Upload, Send, CheckCircle2, RotateCcw, FileDown, X, Save, PenTool, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../lib/supabase";
import { JENIS_LAPORAN_MAP, KECAMATAN_PASAMAN, NAMA_BULAN, STATUS_LABELS } from "../lib/formSchemas";
import { generateSkpPdf } from "../lib/pdfSkpGenerator";

const formatBadgeSatuan = (col, val) => {
  if (val === "" || val === undefined || val === null) return "";
  const n = Number(val);
  if (Number.isNaN(n)) return "";
  const s = n.toLocaleString("id-ID");
  if (col.format === "kg_bln") return `${s} kg/bln`;
  if (col.format === "rp_kg_nospace") return `Rp ${s},-/kg`;
  if (col.format === "rp_kg_space") return `Rp ${s},- /kg`;
  return "";
};

export default function LaporanFormModal({ open, onClose, profile, profiles, existingLaporan, onSaved, onOpenTtd }) {
  const [jenis, setJenis] = useState("pengolahan_ikan");
  const [bulan, setBulan] = useState(new Date().getMonth() + 1);
  const [tahun, setTahun] = useState(new Date().getFullYear());
  const [kecamatan, setKecamatan] = useState(profile?.kecamatan_binaan?.at(0) || KECAMATAN_PASAMAN.at(0));
  const [rows, setRows] = useState([{}]);
  const [catatanRevisi, setCatatanRevisi] = useState("");
  const [loading, setLoading] = useState(false);

  const schema = JENIS_LAPORAN_MAP[jenis] || JENIS_LAPORAN_MAP.pengolahan_ikan;
  const isEdit = Boolean(existingLaporan);
  const status = existingLaporan?.status || "draft";

  const canPenyuluhEdit =
    profile.role === "penyuluh" &&
    (!existingLaporan || ["draft", "revisi_koordinator", "revisi_kabid"].includes(status));

  const canKoordinatorVerify =
    profile.role === "koordinator" && existingLaporan && status === "menunggu_koordinator";

  const canKabidVerify =
    profile.role === "kabid" && existingLaporan && ["menunggu_kabid", "menunggu_koordinator"].includes(status);

  useEffect(() => {
    if (!open) return;
    if (existingLaporan) {
      setJenis(existingLaporan.jenis_laporan);
      setBulan(existingLaporan.bulan);
      setTahun(existingLaporan.tahun);
      setKecamatan(existingLaporan.kecamatan);
      setCatatanRevisi(existingLaporan.catatan_revisi || "");
      supabase
        .from("laporan_items")
        .select("*")
        .eq("laporan_id", existingLaporan.id)
        .order("urutan", { ascending: true })
        .then(({ data }) => {
          setRows(data && data.length ? data.map((d) => d.data_json) : [{}]);
        });
    } else {
      setJenis("pengolahan_ikan");
      setBulan(new Date().getMonth() + 1);
      setTahun(new Date().getFullYear());
      setKecamatan(profile?.kecamatan_binaan?.at(0) || KECAMATAN_PASAMAN.at(0));
      setRows([{}]);
      setCatatanRevisi("");
    }
  }, [open, existingLaporan, profile]);

  if (!open) return null;
  const updateCell = (rIdx, key, val) => {
    setRows((prev) => prev.map((r, i) => (i === rIdx ? { ...r, [key]: val } : r)));
  };

  const addRow = () => setRows((prev) => [...prev, {}]);
  const removeRow = (idx) => setRows((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : [{}]));

  const handleDownloadTemplate = () => {
    const headerRow = ["NO", ...schema.columns.map((c) => c.label)];
    const sampleRow = [
      1,
      ...schema.columns.map((col) => {
        if (col.type === "phone") return "081200000000";
        if (col.type === "number") return 0;
        return "";
      }),
    ];
    const ws = XLSX.utils.aoa_to_sheet([headerRow, sampleRow]);
    // Paksa kolom telepon bertipe Teks (String) di Excel agar angka 0 di depan tidak hilang
    schema.columns.forEach((col, idx) => {
      if (col.type === "phone") {
        const cellAddr = XLSX.utils.encode_cell({ r: 1, c: idx + 1 });
        if (ws[cellAddr]) {
          ws[cellAddr].t = "s";
          ws[cellAddr].z = "@";
        }
      }
    });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template");
    XLSX.writeFile(wb, `TEMPLATE_${jenis.toUpperCase()}_PASAMAN.xlsx`);
    toast.success("Template Excel resmi diunduh (kolom No. Telepon sudah berformat Teks)!");
  };

  const handleImportExcel = (e) => {
    const file = e.target.files?.item(0);
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const wb = XLSX.read(ev.target.result, { type: "binary" });
        const ws = wb.Sheets[wb.SheetNames.at(0)];
        const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "", raw: false });

        const firstColWord = schema.columns[0].label.split(" ")[0].toLowerCase();
        let headerIdx = matrix.findIndex((r) =>
          Array.isArray(r) && r.some((cell) => String(cell).toLowerCase().includes(firstColWord))
        );
        if (headerIdx === -1) headerIdx = 0;

        const headers = (matrix[headerIdx] || []).map((h) => String(h).trim());
        const dataRows = matrix.slice(headerIdx + 1).filter((r) => {
          if (!Array.isArray(r) || !r.some((v) => String(v).trim() !== "")) return false;
          return !r.join(" ").toLowerCase().includes("total");
        });

        if (!dataRows.length) {
          toast.error("Baris data tidak ditemukan. Gunakan 'Download Template Excel'.");
          e.target.value = "";
          return;
        }

        const mapped = dataRows.map((arrRow) => {
          const obj = {};
          schema.columns.forEach((col, cIdx) => {
            const cleanTarget = col.label.split("(")[0].trim().toLowerCase().slice(0, 8);
            let colPos = headers.findIndex((h) => h.toLowerCase().includes(cleanTarget));
            if (colPos === -1) {
              const hasNoCol = headers[0]?.toLowerCase() === "no";
              colPos = hasNoCol ? cIdx + 1 : cIdx;
            }
            let val = arrRow[colPos] ?? "";
            if (col.type === "phone") {
              const digits = String(val).replace(/[^\d+]/g, "");
              val = /^8\d{7,}$/.test(digits) ? `0${digits}` : digits || String(val).trim();
            } else if (col.type === "number") {
              const cleaned = String(val).replace(/rp/gi, "").replace(/kg\/bln/gi, "").replace(/\/kg/gi, "").replace(/\./g, "").replace(/,/g, ".").replace(/[^\d.-]/g, "");
              val = cleaned === "" ? "" : Number(cleaned) || 0;
            } else {
              val = String(val).trim();
            }
            obj[col.key] = val;
          });
          return obj;
        });

        setRows(mapped);
        toast.success(`Berhasil mengimpor ${mapped.length} baris data!`);
      } catch {
        toast.error("Gagal membaca file Excel.");
      }
      e.target.value = "";
    };
    reader.readAsBinaryString(file);
  };
  const saveLaporan = async (nextStatus) => {
    const validRows = rows.filter((r) => Object.values(r).some((v) => String(v ?? "").trim() !== ""));
    if (!validRows.length) {
      toast.error("Isi minimal 1 baris data sebelum menyimpan.");
      return;
    }
    if (nextStatus === "menunggu_koordinator" && !profile.koordinator_id) {
      toast.error("Akun Anda belum dihubungkan ke Koordinator Penyuluh oleh Admin Bidang.");
      return;
    }

    setLoading(true);
    try {
      let lapId = existingLaporan?.id;
      const payload = {
        penyuluh_id: existingLaporan?.penyuluh_id || profile.id,
        koordinator_id: existingLaporan?.koordinator_id || profile.koordinator_id,
        jenis_laporan: jenis,
        bulan: Number(bulan),
        tahun: Number(tahun),
        kecamatan,
        status: nextStatus,
        catatan_revisi: nextStatus === "menunggu_koordinator" ? null : catatanRevisi,
        updated_at: new Date().toISOString(),
      };

      if (lapId) {
        const { error } = await supabase.from("laporan_bulanan").update(payload).eq("id", lapId);
        if (error) throw error;
        await supabase.from("laporan_items").delete().eq("laporan_id", lapId);
      } else {
        const { data: ins, error } = await supabase.from("laporan_bulanan").insert(payload).select().single();
        if (error) throw error;
        lapId = ins.id;
      }

      const itemsToInsert = validRows.map((r, i) => ({
        laporan_id: lapId,
        urutan: i + 1,
        data_json: r,
      }));
      const { error: itemErr } = await supabase.from("laporan_items").insert(itemsToInsert);
      if (itemErr) throw itemErr;

      toast.success(
        nextStatus === "menunggu_koordinator"
          ? "Laporan diajukan ke Koordinator Penyuluh!"
          : "Draft laporan berhasil disimpan!"
      );
      onSaved();
      onClose();
    } catch (err) {
      toast.error("Gagal menyimpan: " + err.message);
    } finally {
      setLoading(false);
    }
  };
  const handleVerifikasi = async (actionType) => {
    setLoading(true);
    try {
      if (actionType === "approve_koor") {
        if (!profile.ttd_url) {
          toast.error("Anda belum membuat Tanda Tangan Digital. Silakan atur TTD terlebih dahulu!");
          setLoading(false);
          onOpenTtd();
          return;
        }
        const { error } = await supabase
          .from("laporan_bulanan")
          .update({
            status: "menunggu_kabid",
            ttd_koordinator_url: profile.ttd_url,
            tgl_validasi_koordinator: new Date().toISOString(),
            catatan_revisi: null,
          })
          .eq("id", existingLaporan.id);
        if (error) throw error;
        toast.success("Laporan disetujui & ditandatangani Koordinator! Diteruskan ke Kepala Bidang.");
      } else if (actionType === "revisi_koor" || actionType === "revisi_kabid") {
        if (!catatanRevisi.trim()) {
          toast.error("Tuliskan catatan revisi agar penyuluh tahu bagian yang harus diperbaiki.");
          setLoading(false);
          return;
        }
        const { error } = await supabase
          .from("laporan_bulanan")
          .update({
            status: actionType === "revisi_koor" ? "revisi_koordinator" : "revisi_kabid",
            catatan_revisi: catatanRevisi.trim(),
          })
          .eq("id", existingLaporan.id);
        if (error) throw error;
        toast.info("Laporan dikembalikan ke Penyuluh untuk direvisi.");
      } else if (actionType === "approve_kabid") {
        if (!profile.ttd_url) {
          toast.error("Anda belum membuat Tanda Tangan Digital Kepala Bidang. Silakan atur TTD terlebih dahulu!");
          setLoading(false);
          onOpenTtd();
          return;
        }
        const nomorSkp = `SKP-PDSKP/${existingLaporan.tahun}/${String(existingLaporan.bulan).padStart(2, "0")}/${existingLaporan.id.slice(0, 6).toUpperCase()}`;
        const { error } = await supabase
          .from("laporan_bulanan")
          .update({
            status: "disetujui_final",
            kabid_id: profile.id,
            ttd_kabid_url: profile.ttd_url,
            tgl_validasi_kabid: new Date().toISOString(),
            nomor_dokumen_skp: nomorSkp,
            catatan_revisi: null,
          })
          .eq("id", existingLaporan.id);
        if (error) throw error;
        toast.success("VALIDASI FINAL BERHASIL! Dokumen resmi SKP siap dicetak.");
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error("Gagal memproses validasi: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    const penyuluh = profiles.find((p) => p.id === (existingLaporan?.penyuluh_id || profile.id));
    const koordinator = profiles.find((p) => p.id === (existingLaporan?.koordinator_id || profile.koordinator_id));
    const kabid = profiles.find((p) => p.id === existingLaporan?.kabid_id) || profiles.find((p) => p.role === "kabid");
    await generateSkpPdf({
      laporan: existingLaporan || {
        jenis_laporan: jenis,
        bulan,
        tahun,
        kecamatan,
        status: "draft",
      },
      items: rows,
      penyuluh,
      koordinator,
      kabid,
    });
  };

  const stInfo = STATUS_LABELS[status] || STATUS_LABELS.draft;
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/60 p-2 sm:p-4 backdrop-blur-xs">
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-extrabold text-slate-900">
                {isEdit ? "Detail & Verifikasi Laporan Bulanan" : "Buat Laporan Bulanan Baru"}
              </h2>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${stInfo.badge}`}>
                {stInfo.label}
              </span>
            </div>
            {existingLaporan?.catatan_revisi && (
              <p className="mt-1 text-xs font-bold text-rose-700">
                Catatan Revisi: {existingLaporan.catatan_revisi}
              </p>
            )}
          </div>
          <button onClick={onClose} className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="text-[11px] font-bold uppercase text-slate-500">Jenis Laporan Bulanan</label>
              <select
                disabled={!canPenyuluhEdit || isEdit}
                value={jenis}
                onChange={(e) => {
                  setJenis(e.target.value);
                  setRows([{}]);
                }}
                className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold"
              >
                {Object.values(JENIS_LAPORAN_MAP).map((j) => (
                  <option key={j.kode} value={j.kode}>{j.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase text-slate-500">Bulan &amp; Tahun</label>
              <div className="mt-1 flex gap-1.5">
                <select
                  disabled={!canPenyuluhEdit}
                  value={bulan}
                  onChange={(e) => setBulan(Number(e.target.value))}
                  className="h-10 flex-1 rounded-xl border border-slate-300 bg-white px-2 text-xs font-bold"
                >
                  {NAMA_BULAN.map((b) => (
                    <option key={b.value} value={b.value}>{b.label}</option>
                  ))}
                </select>
                <input
                  type="number"
                  disabled={!canPenyuluhEdit}
                  value={tahun}
                  onChange={(e) => setTahun(Number(e.target.value))}
                  className="h-10 w-20 rounded-xl border border-slate-300 bg-white px-2 text-center font-mono text-xs font-bold"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase text-slate-500">Kecamatan</label>
              <select
                disabled={!canPenyuluhEdit}
                value={kecamatan}
                onChange={(e) => setKecamatan(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold"
              >
                {(profile.role === "penyuluh" && profile.kecamatan_binaan?.length
                  ? profile.kecamatan_binaan
                  : KECAMATAN_PASAMAN
                ).map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </div>
          </div>

          {canPenyuluhEdit && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={addRow}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" /> Tambah Baris Data
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-300 bg-blue-50 px-3.5 py-2 text-xs font-extrabold text-blue-800 hover:bg-blue-100"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Download Template Excel
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100">
                  <Upload className="h-3.5 w-3.5" /> Import dari Excel (.xlsx)
                  <input type="file" accept=".xlsx,.xls,.csv" onChange={handleImportExcel} className="hidden" />
                </label>
              </div>
              <p className="text-xs text-slate-500">Total: <b>{rows.length}</b> baris data</p>
            </div>
          )}
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-slate-100 text-[11px] font-extrabold uppercase text-slate-700">
                <tr>
                  <th className="w-10 border border-slate-300 px-2 py-2 text-center">No</th>
                  {schema.columns.map((c) => (
                    <th key={c.key} className="min-w-[145px] border border-slate-300 px-2.5 py-2">
                      {c.label}
                    </th>
                  ))}
                  {canPenyuluhEdit && <th className="w-10 border border-slate-300 px-2 py-2 text-center">Hapus</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50">
                    <td className="border border-slate-200 px-2 py-1.5 text-center font-mono font-bold text-slate-500">
                      {rIdx + 1}
                    </td>
                    {schema.columns.map((c) => {
                      const badge = formatBadgeSatuan(c, r[c.key]);
                      return (
                        <td key={c.key} className="border border-slate-200 p-1 align-top">
                          {canPenyuluhEdit ? (
                            <div>
                              <input
                                type={c.type === "number" ? "number" : c.type === "phone" ? "tel" : "text"}
                                placeholder={c.type === "phone" ? "0812..." : ""}
                                value={r[c.key] ?? ""}
                                onChange={(e) => updateCell(rIdx, c.key, e.target.value)}
                                className="h-8 w-full rounded-lg border border-transparent px-2 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
                              />
                              {badge && (
                                <span className="mt-0.5 block px-2 font-mono text-[10px] font-bold text-emerald-700">
                                  {badge}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="block px-2 py-1 font-medium text-slate-800">
                              {badge || (r[c.key] ?? "-")}
                            </span>
                          )}
                        </td>
                      );
                    })}
                    {canPenyuluhEdit && (
                      <td className="border border-slate-200 px-2 py-1 text-center">
                        <button
                          type="button"
                          onClick={() => removeRow(rIdx)}
                          className="rounded-lg p-1 text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {(canKoordinatorVerify || canKabidVerify) && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5">
              <label className="text-xs font-extrabold text-amber-950">
                Catatan Pemeriksaan / Alasan Revisi (Wajib diisi jika mengembalikan laporan ke Penyuluh):
              </label>
              <input
                type="text"
                placeholder="Contoh: Mohon lengkapi nomor telepon UPI atau perbaiki satuan kg..."
                value={catatanRevisi}
                onChange={(e) => setCatatanRevisi(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-amber-300 bg-white px-3 text-xs"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-slate-50 px-5 py-3.5">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-extrabold text-slate-800 hover:bg-slate-100"
          >
            <FileDown className="h-4 w-4 text-emerald-700" />
            {status === "disetujui_final" ? "Cetak PDF Resmi SKP (Bertanda Tangan)" : "Pratinjau Draft PDF"}
          </button>

          <div className="flex flex-wrap gap-2">
            {canPenyuluhEdit && (
              <>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => saveLaporan("draft")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <Save className="h-3.5 w-3.5" /> Simpan Draft
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => saveLaporan("menunggu_koordinator")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-800"
                >
                  <Send className="h-3.5 w-3.5" /> Ajukan Verifikasi ke Koordinator
                </button>
              </>
            )}

            {canKoordinatorVerify && (
              <>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleVerifikasi("revisi_koor")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-extrabold text-rose-700 hover:bg-rose-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Kembalikan (Revisi)
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleVerifikasi("approve_koor")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-blue-800"
                >
                  <PenTool className="h-3.5 w-3.5" /> Setujui &amp; Bubuhkan TTD Koordinator
                </button>
              </>
            )}

            {canKabidVerify && (
              <>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleVerifikasi("revisi_kabid")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-extrabold text-rose-700 hover:bg-rose-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Kembalikan ke Penyuluh
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleVerifikasi("approve_kabid")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white shadow-md hover:bg-emerald-800"
                >
                  <CheckCircle2 className="h-4 w-4" /> Validasi Final &amp; TTD Kepala Bidang (SKP)
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
