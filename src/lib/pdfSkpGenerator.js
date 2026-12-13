import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
import * as XLSX from "xlsx";
import { JENIS_LAPORAN_MAP, NAMA_BULAN } from "./formSchemas";
import { supabase } from "./supabase";

const DEFAULT_KOP = {
  baris_1: "PEMERINTAH KABUPATEN PASAMAN",
  baris_2: "DINAS PERIKANAN DAN PANGAN",
  baris_3: "BIDANG PENGOLAHAN DAN DAYA SAING PRODUK KELAUTAN DAN PERIKANAN (PDSPKP)",
  alamat: "Jl. Jenderal Sudirman, Lubuk Sikaping, Kabupaten Pasaman, Sumatera Barat 26318",
  kontak: "Email: diskanpangan@pasamankab.go.id | Website: www.pasamankab.go.id",
  logo_url: "",
};

async function fetchKopSettings() {
  try {
    const { data } = await supabase.from("app_settings").select("*").eq("id", 1).single();
    return data ? { ...DEFAULT_KOP, ...data } : DEFAULT_KOP;
  } catch {
    return DEFAULT_KOP;
  }
}

const calcComputedVal = (col, rowObj) => {
  if (col.type === "computed_sum" && Array.isArray(col.sumKeys)) {
    return col.sumKeys.reduce((acc, k) => acc + (Number(rowObj[k]) || 0), 0);
  }
  return rowObj[col.key];
};

const formatCellValue = (col, raw) => {
  if (col.type === "computed_sum") {
    const n = Number(raw) || 0;
    return n === 0 ? "-" : n.toLocaleString("id-ID");
  }
  if (raw === "" || raw === undefined || raw === null) return "";
  if (col.type === "phone") {
    const s = String(raw).trim();
    return /^8\d{7,}$/.test(s) ? `0${s}` : s;
  }
  if (col.type === "number") {
    const n = Number(raw);
    if (Number.isNaN(n)) return String(raw);
    const numStr = n.toLocaleString("id-ID");
    if (col.format === "kg_bln") return `${numStr} kg/bln`;
    if (col.format === "kg_bln_cap") return `${numStr} Kg/bln`;
    if (col.format === "rp_plain") return `Rp${numStr}`;
    if (col.format === "rp_kg_nospace") return `Rp ${numStr},-/kg`;
    if (col.format === "rp_kg_space") return `Rp ${numStr},- /kg`;
    return numStr;
  }
  return String(raw);
};

async function urlToDataUrl(url) {
  if (!url) return null;
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}
async function drawOfficialKop(doc, kop) {
  const pageW = doc.internal.pageSize.getWidth();
  const logoImg = await urlToDataUrl(kop.logo_url);
  if (logoImg) {
    doc.addImage(logoImg, "PNG", 16, 10, 18, 22);
  }
  const centerX = logoImg ? pageW / 2 + 6 : pageW / 2;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.text(String(kop.baris_1 || "").toUpperCase(), centerX, 14.5, { align: "center" });

  doc.setFontSize(13.5);
  doc.text(String(kop.baris_2 || "").toUpperCase(), centerX, 20.2, { align: "center" });

  doc.setFont("helvetica", "italic");
  doc.setFontSize(8);
  let nextY = 24.8;
  if (kop.alamat) {
    doc.text(String(kop.alamat), centerX, nextY, { align: "center" });
    nextY += 3.8;
  }
  if (kop.kontak) {
    doc.text(String(kop.kontak), centerX, nextY, { align: "center" });
    nextY += 3.5;
  }

  const lineY = Math.max(nextY, 32);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.7);
  doc.line(14, lineY, pageW - 14, lineY);
  doc.setLineWidth(0.2);
  doc.line(14, lineY + 1, pageW - 14, lineY + 1);

  return lineY + 7;
}

export async function generateSkpPdf({ laporan, items, penyuluh, koordinator, kabid }) {
  const schema = JENIS_LAPORAN_MAP[laporan.jenis_laporan];
  if (!schema) throw new Error("Jenis laporan tidak dikenali");

  const kop = await fetchKopSettings();
  const bulanObj = NAMA_BULAN.find((b) => b.value === Number(laporan.bulan));
  const bulanNama = bulanObj ? bulanObj.label : String(laporan.bulan);
  const isAki = laporan.jenis_laporan === "aki";
  const pageFormat = schema?.pageSize === "f4" ? [215, 330] : "a4";
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: pageFormat });
  const pageW = doc.internal.pageSize.getWidth();

  const afterKopY = await drawOfficialKop(doc, kop);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text(schema.judulPdf, pageW / 2, afterKopY, { align: "center" });

  doc.setFontSize(9.5);
  doc.text(`BULAN ${bulanNama} ${laporan.tahun}`, pageW / 2, afterKopY + 5, { align: "center" });

  doc.setFontSize(8.5);
  doc.setFont("helvetica", "normal");
  const infoStartY = afterKopY + 11;
  doc.text(`Wilayah / Kecamatan : ${laporan.kecamatan}`, 14, infoStartY);
  doc.text(`Penyuluh Perikanan   : ${penyuluh?.nama_lengkap || "-"} (NIP. ${penyuluh?.nip || "-"})`, 14, infoStartY + 4.5);
  if (laporan.nomor_dokumen_skp) {
    doc.setFont("helvetica", "bold");
    doc.text(`No. Validasi SKP : ${laporan.nomor_dokumen_skp}`, pageW - 14, infoStartY, { align: "right" });
  }
  const cols = [{ header: "NO", dataKey: "no" }, ...schema.columns.map((c) => ({ header: c.label, dataKey: c.key }))];

  const bodyRows = items.map((rowObj, idx) => {
    const r = { no: idx + 1 };
    schema.columns.forEach((c) => {
      r[c.key] = formatCellValue(c, calcComputedVal(c, rowObj));
    });
    return r;
  });

  const totalRow = { no: "" };
  schema.columns.forEach((c, idx) => {
    if (idx === 0) {
      totalRow[c.key] = "Total";
    } else if (c.sum) {
      const sumVal = items.reduce((acc, it) => acc + (Number(calcComputedVal(c, it)) || 0), 0);
      totalRow[c.key] = sumVal === 0 ? "-" : sumVal.toLocaleString("id-ID");
      if (c.format) totalRow[c.key] = formatCellValue(c, sumVal);
    } else {
      totalRow[c.key] = "";
    }
  });
  bodyRows.push(totalRow);

  const akiHeadRows = isAki
    ? [
        [
          { content: "No", rowSpan: 2, styles: { halign: "center", valign: "middle" } },
          { content: "Jenis Ikan", rowSpan: 2, styles: { halign: "center", valign: "middle" } },
          { content: "Instansi", colSpan: 5, styles: { halign: "center", valign: "middle" } },
          { content: "Total (Kg)", rowSpan: 2, styles: { halign: "center", valign: "middle" } },
        ],
        ["SPPG", "Lapas", "Lembaga\nPendidikan", "PMM 1\n(Tetap)", "Rumah\nSakit"],
      ]
    : undefined;

  autoTable(doc, {
    startY: infoStartY + 8,
    columns: cols,
    head: akiHeadRows,
    body: bodyRows,
    theme: "grid",
    styles: {
      fontSize: isAki ? 8 : 7.5,
      cellPadding: 2,
      textColor: "#0f172a",
      lineColor: "#334155",
      lineWidth: 0.25,
      valign: "middle",
    },
    headStyles: {
      fillColor: isAki ? "#ffffff" : "#e2e8f0",
      textColor: "#0f172a",
      fontStyle: "bold",
      halign: "center",
    },
    didParseCell: (data) => {
      if (data.row.index === bodyRows.length - 1) {
        data.cell.styles.fontStyle = "bold";
        if (!isAki) data.cell.styles.fillColor = "#f1f5f9";
      }
      if (data.column.dataKey === "no") {
        data.cell.styles.halign = "center";
      } else if (isAki && data.column.dataKey !== "jenis_ikan" && data.section === "body") {
        data.cell.styles.halign = "right";
      }
    },
  });

  let finalY = (doc.lastAutoTable?.finalY || 140) + 10;
  if (finalY > (isAki ? 245 : 165)) {
    doc.addPage();
    finalY = 20;
  }

  const tglSah = laporan.tgl_validasi_kabid
    ? new Date(laporan.tgl_validasi_kabid).toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" })
    : new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });

  const jabatanTerpilih = kabid?.jabatan || "Kabid PDSPKP";
  const rightX = pageW - 82;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Lubuk Sikaping, ${tglSah}`, rightX, finalY);
  doc.text(jabatanTerpilih, rightX, finalY + 5);

  const ttdKabidImg = await urlToDataUrl(laporan.ttd_kabid_url || kabid?.ttd_url);
  if (ttdKabidImg) {
    doc.addImage(ttdKabidImg, "PNG", rightX + 2, finalY + 6.5, 38, 17);
  }

  doc.setFont("helvetica", "bold");
  doc.text(kabid?.nama_lengkap || "SAHLAN SIREGAR, S.Pi", rightX, finalY + 27);
  doc.setFont("helvetica", "normal");
  doc.text(`NIP. ${kabid?.nip || "198404042010011018"}`, rightX, finalY + 31.5);

  if (laporan.status === "disetujui_final") {
    const qrPayload = `SAH SKP ${kop.baris_2} PASAMAN | No: ${laporan.nomor_dokumen_skp || laporan.id} | Penyuluh: ${penyuluh?.nama_lengkap} | ${jabatanTerpilih}: ${kabid?.nama_lengkap}`;
    const qrDataUrl = await QRCode.toDataURL(qrPayload, { width: 120, margin: 1 });
    doc.addImage(qrDataUrl, "PNG", 18, finalY + 3, 22, 22);
    doc.setFontSize(6.5);
    doc.text("Dokumen Sah Bukti Dukung SKP", 29, finalY + 28, { align: "center" });
  }

  const fileName = `SKP_${laporan.jenis_laporan}_${laporan.kecamatan}_${bulanNama}_${laporan.tahun}.pdf`;
  doc.save(fileName);
}
export async function generateRekapKabupaten({ jenisLaporan, bulan, tahun, laporanList, allItemsMap, kabid, format = "pdf" }) {
  const schema = JENIS_LAPORAN_MAP[jenisLaporan];
  if (!schema) throw new Error("Jenis laporan tidak dikenali");

  const kop = await fetchKopSettings();
  const bulanObj = NAMA_BULAN.find((b) => b.value === Number(bulan));
  const bulanNama = bulanObj ? bulanObj.label : String(bulan);
  const isAki = jenisLaporan === "aki";

  let mergedRows = [];
  if (isAki) {
    const groupedMap = new Map();
    laporanList.forEach((lap) => {
      const rows = allItemsMap[lap.id] || [];
      rows.forEach((r) => {
        const ikanKey = String(r.jenis_ikan || "").trim().toLowerCase();
        if (!ikanKey) return;
        if (!groupedMap.has(ikanKey)) {
          groupedMap.set(ikanKey, {
            jenis_ikan: String(r.jenis_ikan || "").trim(),
            sppg: 0,
            lapas: 0,
            lembaga_pendidikan: 0,
            pmm1_tetap: 0,
            rumah_sakit: 0,
          });
        }
        const target = groupedMap.get(ikanKey);
        target.sppg += Number(r.sppg) || 0;
        target.lapas += Number(r.lapas) || 0;
        target.lembaga_pendidikan += Number(r.lembaga_pendidikan) || 0;
        target.pmm1_tetap += Number(r.pmm1_tetap) || 0;
        target.rumah_sakit += Number(r.rumah_sakit) || 0;
      });
    });
    mergedRows = Array.from(groupedMap.values());
  } else {
    laporanList.forEach((lap) => {
      const rows = allItemsMap[lap.id] || [];
      rows.forEach((r) => {
        mergedRows.push({ ...r, _kecamatan: lap.kecamatan });
      });
    });
  }

  if (!mergedRows.length) {
    throw new Error("Belum ada baris data laporan pada jenis & periode yang dipilih.");
  }

  const colsRekap = isAki
    ? [{ header: "NO", dataKey: "no" }, ...schema.columns.map((c) => ({ header: c.label, dataKey: c.key }))]
    : [
        { header: "NO", dataKey: "no" },
        ...schema.columns.slice(0, 2).map((c) => ({ header: c.label.toUpperCase(), dataKey: c.key })),
        { header: "KECAMATAN", dataKey: "_kecamatan" },
        ...schema.columns.slice(2).map((c) => ({ header: c.label.toUpperCase(), dataKey: c.key })),
      ];

  if (format === "excel") {
    const excelData = mergedRows.map((rowObj, idx) => {
      const obj = { NO: idx + 1 };
      colsRekap.slice(1).forEach((col) => {
        const sc = schema.columns.find((x) => x.key === col.dataKey);
        obj[col.header] = sc ? (calcComputedVal(sc, rowObj) ?? "") : (rowObj[col.dataKey] ?? "");
      });
      return obj;
    });
    const ws = XLSX.utils.json_to_sheet(excelData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Rekap Kabupaten");
    XLSX.writeFile(wb, `REKAP_KAB_PASAMAN_${jenisLaporan}_${bulanNama}_${tahun}.xlsx`);
    return;
  }

  const doc = new jsPDF({ orientation: isAki ? "portrait" : "landscape", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const afterKopY = await drawOfficialKop(doc, kop);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text(schema.judulPdf, pageW / 2, afterKopY, { align: "center" });

  doc.setFontSize(9.5);
  doc.text(`BULAN ${bulanNama} ${tahun}`, pageW / 2, afterKopY + 5, { align: "center" });
  const bodyRows = mergedRows.map((rowObj, idx) => {
    const r = { no: idx + 1, _kecamatan: rowObj._kecamatan || "-" };
    schema.columns.forEach((c) => {
      r[c.key] = formatCellValue(c, calcComputedVal(c, rowObj));
    });
    return r;
  });

  const totalRow = { no: "", _kecamatan: "" };
  schema.columns.forEach((c, idx) => {
    if (idx === 0) {
      totalRow[c.key] = isAki ? "Total" : "TOTAL KABUPATEN";
    } else if (c.sum) {
      const sumVal = mergedRows.reduce((acc, it) => acc + (Number(calcComputedVal(c, it)) || 0), 0);
      totalRow[c.key] = sumVal === 0 ? "-" : sumVal.toLocaleString("id-ID");
      if (c.format) totalRow[c.key] = formatCellValue(c, sumVal);
    } else {
      totalRow[c.key] = "";
    }
  });
  bodyRows.push(totalRow);

  const akiHeadRows = isAki
    ? [
        [
          { content: "No", rowSpan: 2, styles: { halign: "center", valign: "middle" } },
          { content: "Jenis Ikan", rowSpan: 2, styles: { halign: "center", valign: "middle" } },
          { content: "Instansi", colSpan: 5, styles: { halign: "center", valign: "middle" } },
          { content: "Total (Kg)", rowSpan: 2, styles: { halign: "center", valign: "middle" } },
        ],
        ["SPPG", "Lapas", "Lembaga\nPendidikan", "PMM 1\n(Tetap)", "Rumah\nSakit"],
      ]
    : undefined;

  autoTable(doc, {
    startY: afterKopY + 9,
    columns: colsRekap,
    head: akiHeadRows,
    body: bodyRows,
    theme: "grid",
    styles: {
      fontSize: isAki ? 8 : 7.2,
      cellPadding: isAki ? 2 : 1.8,
      textColor: "#0f172a",
      lineColor: "#334155",
      lineWidth: 0.25,
      valign: "middle",
    },
    headStyles: {
      fillColor: isAki ? "#ffffff" : "#e2e8f0",
      textColor: "#0f172a",
      fontStyle: "bold",
      halign: "center",
    },
    didParseCell: (data) => {
      if (data.row.index === bodyRows.length - 1) {
        data.cell.styles.fontStyle = "bold";
        if (!isAki) data.cell.styles.fillColor = "#f1f5f9";
      }
      if (data.column.dataKey === "no") {
        data.cell.styles.halign = "center";
      } else if (isAki && data.column.dataKey !== "jenis_ikan" && data.section === "body") {
        data.cell.styles.halign = "right";
      }
    },
  });

  let finalY = (doc.lastAutoTable?.finalY || 140) + 10;
  if (finalY > (isAki ? 245 : 165)) {
    doc.addPage();
    finalY = 20;
  }

  const tglCetak = new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });
  const jabatanTerpilih = kabid?.jabatan || "Kabid PDSPKP";
  const rightX = pageW - 82;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Lubuk Sikaping, ${tglCetak}`, rightX, finalY);
  doc.text(jabatanTerpilih, rightX, finalY + 5);

  const ttdKabidImg = await urlToDataUrl(kabid?.ttd_url);
  if (ttdKabidImg) {
    doc.addImage(ttdKabidImg, "PNG", rightX + 2, finalY + 6.5, 38, 17);
  }

  doc.setFont("helvetica", "bold");
  doc.text(kabid?.nama_lengkap || "SAHLAN SIREGAR, S.Pi", rightX, finalY + 27);
  doc.setFont("helvetica", "normal");
  doc.text(`NIP. ${kabid?.nip || "198404042010011018"}`, rightX, finalY + 31.5);

  const qrPayload = `REKAP ${kop.baris_2} PASAMAN | ${schema.judulPdf} | ${bulanNama} ${tahun} | ${jabatanTerpilih}: ${kabid?.nama_lengkap || "SAHLAN SIREGAR, S.Pi"}`;
  const qrDataUrl = await QRCode.toDataURL(qrPayload, { width: 120, margin: 1 });
  doc.addImage(qrDataUrl, "PNG", 18, finalY + 3, 22, 22);
  doc.setFontSize(6.5);
  doc.text("Rekap Resmi BIDANG PDSPKP", 29, finalY + 28, { align: "center" });

  doc.save(`REKAP_KAB_PASAMAN_${jenisLaporan}_${bulanNama}_${tahun}.pdf`);
}
