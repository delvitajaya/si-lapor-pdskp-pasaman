import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
import * as XLSX from "xlsx";
import { JENIS_LAPORAN_MAP, NAMA_BULAN } from "./formSchemas";

const fmtNum = (val) => {
  const n = Number(val);
  if (Number.isNaN(n)) return String(val ?? "");
  return n.toLocaleString("id-ID");
};

const formatCellValue = (col, raw) => {
  if (raw === "" || raw === undefined || raw === null) return "-";
  if (col.type === "phone") {
    const s = String(raw).trim();
    return /^8\d{7,}$/.test(s) ? `0${s}` : s;
  }
  if (col.type === "number") {
    const n = Number(raw);
    if (Number.isNaN(n)) return String(raw);
    const numStr = n.toLocaleString("id-ID");
    if (col.format === "kg_bln") return `${numStr} kg/bln`;
    if (col.format === "rp_kg_nospace") return `Rp ${numStr},-/kg`;
    if (col.format === "rp_kg_space") return `Rp ${numStr},- /kg`;
    return numStr;
  }
  return String(raw);
};
  const n = Number(val);
  if (Number.isNaN(n)) return String(val ?? "");
  return n.toLocaleString("id-ID");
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

export async function generateSkpPdf({ laporan, items, penyuluh, koordinator, kabid }) {
  const schema = JENIS_LAPORAN_MAP[laporan.jenis_laporan];
  if (!schema) throw new Error("Jenis laporan tidak dikenali");

  const bulanObj = NAMA_BULAN.find((b) => b.value === Number(laporan.bulan));
  const bulanNama = bulanObj ? bulanObj.label : String(laporan.bulan);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(schema.judulPdf, pageW / 2, 14, { align: "center" });
  doc.text(`${schema.subjudulPdf} BULAN ${bulanNama} ${laporan.tahun}`, pageW / 2, 19.5, { align: "center" });
  doc.text("KABUPATEN PASAMAN", pageW / 2, 25, { align: "center" });

  doc.setFontSize(8.5);
  doc.setFont("helvetica", "normal");
  doc.text(`Wilayah / Kecamatan : ${laporan.kecamatan}`, 14, 32);
  doc.text(`Penyuluh Perikanan   : ${penyuluh?.nama_lengkap || "-"} (NIP. ${penyuluh?.nip || "-"})`, 14, 36.5);
  if (laporan.nomor_dokumen_skp) {
    doc.setFont("helvetica", "bold");
    doc.text(`No. Validasi SKP : ${laporan.nomor_dokumen_skp}`, pageW - 14, 32, { align: "right" });
  }

  const cols = [{ header: "NO", dataKey: "no" }, ...schema.columns.map((c) => ({ header: c.label.toUpperCase(), dataKey: c.key }))];

  const bodyRows = items.map((rowObj, idx) => {
    const r = { no: idx + 1 };
    schema.columns.forEach((c) => {
      r[c.key] = formatCellValue(c, rowObj[c.key]);
    });
    return r;
  });

  const totalRow = { no: "" };
  schema.columns.forEach((c, idx) => {
    if (idx === 0) {
      totalRow[c.key] = "TOTAL";
    } else if (c.sum) {
      const sumVal = items.reduce((acc, it) => acc + (Number(it[c.key]) || 0), 0);
      totalRow[c.key] = formatCellValue(c, sumVal);
    } else {
      totalRow[c.key] = "";
    }
  });
  bodyRows.push(totalRow);
  
  autoTable(doc, {
    startY: 40,
    columns: cols,
    body: bodyRows,
    theme: "grid",
    styles: {
      fontSize: 7.5,
      cellPadding: 2,
      textColor: "#1e293b",
      lineColor: "#64748b",
      lineWidth: 0.2,
      valign: "middle",
    },
    headStyles: {
      fillColor: "#e2e8f0",
      textColor: "#0f172a",
      fontStyle: "bold",
      halign: "center",
    },
    didParseCell: (data) => {
      if (data.row.index === bodyRows.length - 1) {
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.fillColor = "#f1f5f9";
      }
      if (data.column.dataKey === "no") {
        data.cell.styles.halign = "center";
      }
    },
  });
  let finalY = (doc.lastAutoTable?.finalY || 140) + 10;
  if (finalY > 165) {
    doc.addPage();
    finalY = 20;
  }

  const tglSah = laporan.tgl_validasi_kabid
    ? new Date(laporan.tgl_validasi_kabid).toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" })
    : new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });

  const leftX = 35;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("Mengetahui / Telah Diverifikasi,", leftX, finalY);
  doc.text("Koordinator Penyuluh Perikanan", leftX, finalY + 4.5);

  const ttdKoorImg = await urlToDataUrl(laporan.ttd_koordinator_url || koordinator?.ttd_url);
  if (ttdKoorImg) {
    doc.addImage(ttdKoorImg, "PNG", leftX + 4, finalY + 6, 36, 16);
  }

  doc.setFont("helvetica", "bold");
  doc.text(koordinator?.nama_lengkap || "(....................................)", leftX, finalY + 26);
  doc.setFont("helvetica", "normal");
  doc.text(`NIP. ${koordinator?.nip || "-"}`, leftX, finalY + 30.5);

  const jabatanTerpilih = kabid?.jabatan || "Kabid PDS";
  const rightX = pageW - 95;
  doc.text(`Lubuk Sikaping, ${tglSah}`, rightX, finalY);
  doc.text(jabatanTerpilih, rightX, finalY + 4.5);

  const ttdKabidImg = await urlToDataUrl(laporan.ttd_kabid_url || kabid?.ttd_url);
  if (ttdKabidImg) {
    doc.addImage(ttdKabidImg, "PNG", rightX + 4, finalY + 6, 36, 16);
  }

  doc.setFont("helvetica", "bold");
  doc.text(kabid?.nama_lengkap || "SAHLAN SIREGAR, S.Pi", rightX, finalY + 26);
  doc.setFont("helvetica", "normal");
  doc.text(`NIP. ${kabid?.nip || "198404042010011018"}`, rightX, finalY + 30.5);

  if (laporan.status === "disetujui_final") {
    const qrPayload = `SAH SKP DINAS PERIKANAN PASAMAN | No: ${laporan.nomor_dokumen_skp || laporan.id} | Penyuluh: ${penyuluh?.nama_lengkap} | ${jabatanTerpilih}: ${kabid?.nama_lengkap || "SAHLAN SIREGAR, S.Pi"}`;
    const qrDataUrl = await QRCode.toDataURL(qrPayload, { width: 120, margin: 1 });
    doc.addImage(qrDataUrl, "PNG", pageW / 2 - 11, finalY + 3, 22, 22);
    doc.setFontSize(6.5);
    doc.text("Dokumen Sah Bukti Dukung SKP", pageW / 2, finalY + 28, { align: "center" });
  }

  const fileName = `SKP_${laporan.jenis_laporan}_${laporan.kecamatan}_${bulanNama}_${laporan.tahun}.pdf`;
  doc.save(fileName);
}

export async function generateRekapKabupaten({ jenisLaporan, bulan, tahun, laporanList, allItemsMap, kabid, format = "pdf" }) {
  const schema = JENIS_LAPORAN_MAP[jenisLaporan];
  if (!schema) throw new Error("Jenis laporan tidak dikenali");

  const bulanObj = NAMA_BULAN.find((b) => b.value === Number(bulan));
  const bulanNama = bulanObj ? bulanObj.label : String(bulan);

  // Gabungkan semua baris dari tiap laporan kecamatan
  const mergedRows = [];
  laporanList.forEach((lap) => {
    const rows = allItemsMap[lap.id] || [];
    rows.forEach((r) => {
      mergedRows.push({
        ...r,
        _kecamatan: lap.kecamatan,
      });
    });
  });

  if (!mergedRows.length) {
    throw new Error("Belum ada baris data laporan pada jenis & periode yang dipilih.");
  }

  // Susun kolom dengan menyisipkan KECAMATAN di tengah/awal
  const colsWithKec = [
    { header: "NO", dataKey: "no" },
    ...schema.columns.slice(0, 3).map((c) => ({ header: c.label.toUpperCase(), dataKey: c.key })),
    { header: "KECAMATAN", dataKey: "_kecamatan" },
    ...schema.columns.slice(3).map((c) => ({ header: c.label.toUpperCase(), dataKey: c.key })),
  ];

  // Jika format Excel (.xlsx)
  if (format === "excel") {
    const excelData = mergedRows.map((rowObj, idx) => {
      const obj = { NO: idx + 1 };
      colsWithKec.slice(1).forEach((col) => {
        obj[col.header] = rowObj[col.dataKey] ?? "";
      });
      return obj;
    });
    const ws = XLSX.utils.json_to_sheet(excelData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Rekap Kabupaten");
    XLSX.writeFile(wb, `REKAP_KAB_PASAMAN_${jenisLaporan}_${bulanNama}_${tahun}.xlsx`);
    return;
  }

  // Format PDF Resmi Rekap Kabupaten Pasaman
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(schema.judulPdf, pageW / 2, 14, { align: "center" });
  doc.text(`${schema.subjudulPdf} BULAN ${bulanNama} ${tahun}`, pageW / 2, 19.5, { align: "center" });
  doc.text("KABUPATEN PASAMAN", pageW / 2, 25, { align: "center" });

 const bodyRows = mergedRows.map((rowObj, idx) => {
    const r = { no: idx + 1, _kecamatan: rowObj._kecamatan || "-" };
    schema.columns.forEach((c) => {
      r[c.key] = formatCellValue(c, rowObj[c.key]);
    });
    return r;
  });

  const totalRow = { no: "", _kecamatan: "" };
  schema.columns.forEach((c, idx) => {
    if (idx === 0) {
      totalRow[c.key] = "TOTAL KABUPATEN";
    } else if (c.sum) {
      const sumVal = mergedRows.reduce((acc, it) => acc + (Number(it[c.key]) || 0), 0);
      totalRow[c.key] = formatCellValue(c, sumVal);
    } else {
      totalRow[c.key] = "";
    }
  });
  bodyRows.push(totalRow);

  autoTable(doc, {
    startY: 31,
    columns: colsWithKec,
    body: bodyRows,
    theme: "grid",
    styles: {
      fontSize: 7.2,
      cellPadding: 1.8,
      textColor: "#1e293b",
      lineColor: "#64748b",
      lineWidth: 0.2,
      valign: "middle",
    },
    headStyles: {
      fillColor: "#e2e8f0",
      textColor: "#0f172a",
      fontStyle: "bold",
      halign: "center",
    },
    didParseCell: (data) => {
      if (data.row.index === bodyRows.length - 1) {
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.fillColor = "#f1f5f9";
      }
      if (data.column.dataKey === "no") {
        data.cell.styles.halign = "center";
      }
    },
  });

  let finalY = (doc.lastAutoTable?.finalY || 140) + 10;
  if (finalY > 165) {
    doc.addPage();
    finalY = 20;
  }

  const tglCetak = new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });
  const jabatanTerpilih = kabid?.jabatan || "Kabid PDS";
  const rightX = pageW - 95;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Lubuk Sikaping, ${tglCetak}`, rightX, finalY);
  doc.text(jabatanTerpilih, rightX, finalY + 4.5);

  const ttdKabidImg = await urlToDataUrl(kabid?.ttd_url);
  if (ttdKabidImg) {
    doc.addImage(ttdKabidImg, "PNG", rightX + 4, finalY + 6, 36, 16);
  }

  doc.setFont("helvetica", "bold");
  doc.text(kabid?.nama_lengkap || "SAHLAN SIREGAR, S.Pi", rightX, finalY + 26);
  doc.setFont("helvetica", "normal");
  doc.text(`NIP. ${kabid?.nip || "198404042010011018"}`, rightX, finalY + 30.5);

  const qrPayload = `REKAP KABUPATEN PASAMAN | ${schema.judulPdf} | ${bulanNama} ${tahun} | ${jabatanTerpilih}: ${kabid?.nama_lengkap || "SAHLAN SIREGAR, S.Pi"}`;
  const qrDataUrl = await QRCode.toDataURL(qrPayload, { width: 120, margin: 1 });
  doc.addImage(qrDataUrl, "PNG", 20, finalY + 3, 22, 22);
  doc.setFontSize(6.5);
  doc.text("Rekap Resmi Bidang PDSKP", 31, finalY + 28, { align: "center" });

  doc.save(`REKAP_KAB_PASAMAN_${jenisLaporan}_${bulanNama}_${tahun}.pdf`);
}
