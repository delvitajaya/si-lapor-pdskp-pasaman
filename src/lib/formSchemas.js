export const KECAMATAN_PASAMAN = [
  "LUBUK SIKAPING",
  "BONJOL",
  "TIGO NAGARI",
  "SIMPANG ALAHAN MATI",
  "PANTI",
  "DUO KOTO",
  "RAO",
  "RAO UTARA",
  "RAO SELATAN",
  "MAPAT TUNGGUL",
  "MAPAT TUNGGUL SELATAN",
  "PADANG GELUGUR",
];

export const NAMA_BULAN = [
  { value: 1, label: "JANUARI" },
  { value: 2, label: "FEBRUARI" },
  { value: 3, label: "MARET" },
  { value: 4, label: "APRIL" },
  { value: 5, label: "MEI" },
  { value: 6, label: "JUNI" },
  { value: 7, label: "JULI" },
  { value: 8, label: "AGUSTUS" },
  { value: 9, label: "SEPTEMBER" },
  { value: 10, label: "OKTOBER" },
  { value: 11, label: "NOVEMBER" },
  { value: 12, label: "DESEMBER" },
];

export const STATUS_LABELS = {
  draft: { label: "Belum Dikirim", badge: "bg-slate-100 text-slate-700 border-slate-300" },
  menunggu_koordinator: { label: "Menunggu Verifikasi Koordinator", badge: "bg-amber-100 text-amber-800 border-amber-300" },
  revisi_koordinator: { label: "Revisi dari Koordinator", badge: "bg-rose-100 text-rose-800 border-rose-300" },
  menunggu_kabid: { label: "Menunggu Validasi Kabid", badge: "bg-sky-100 text-[#0369A1] border-sky-300" },
  revisi_kabid: { label: "Revisi dari Kabid", badge: "bg-rose-100 text-rose-800 border-rose-300" },
  disetujui_final: { label: "SAH / Disetujui Kabid (SKP)", badge: "bg-emerald-100 text-emerald-800 border-emerald-300" },
};

export const HARGA_IKAN_BAKU_LIST = [
  "Tongkol",
  "Tuna",
  "Kembung",
  "Teri",
  "Udang",
  "Baledang",
  "Sarden",
  "Kekerangan (Kerang, Pensi, Langkitang, dll)",
  "Mas",
  "Nila",
  "Lele",
  "Patin",
  "Gurame",
  "Baung",
  "Gariang",
  "Belut",
  "Lele Asap & Ikan Asap Lainnya",
  "Ikan Asin",
  "Dori Fillet",
];

export const IKAN_OLAHAN_INDONESIA_LIST = [
  "Lele",
  "Nila",
  "Mas",
  "Patin",
  "Gurame",
  "Gabus",
  "Baung",
  "Gariang",
  "Belut",
  "Bawal Air Tawar",
  "Tawes",
  "Sepat",
  "Mujair",
  "Sidat",
  "Bandeng",
  "Tongkol",
  "Tuna",
  "Cakalang",
  "Tenggiri",
  "Kembung",
  "Sarden / Lemuru",
  "Layang",
  "Selar",
  "Kakap Merah",
  "Kakap Putih",
  "Kerapu",
  "Bawal Laut",
  "Kuwe / Simba",
  "Manyung / Jambal",
  "Pari",
  "Hiu",
  "Cumi-cumi",
  "Sotong",
  "Gurita",
  "Udang Vaname",
  "Udang Windu",
  "Udang Rebon / Ebi",
  "Kepiting Bakau",
  "Rajungan",
  "Kerang Darah / Hijau / Pensi",
  "Teri",
  "Belanak",
  "Kurisi / Swanggi",
  "Kuniran",
  "Campuran Ikan Rucah / Surimi",
];

export const IKAN_STOK_TOKE_LIST = [
  "Lele",
  "Nila",
  "Mas",
  "Patin",
  "Gurame",
];
// Template mengikuti contoh Excel resmi Bidang PDSPKP (Juli 2026).
// "judul": baris judul cetakan, {periode} diganti "BULAN JULI 2026".
// "posisiKecamatan": letak kolom KECAMATAN (diisi otomatis dari laporan).
const k = (key, label, extra = {}) => ({ key, label, ...extra });
const angka = { type: "number" };
const hp = { type: "phone" };
const pilih = (options) => ({ type: "select", options });
const ppl = k("ppl_nagari", "PPL NAGARI");
const banyak = (options) => ({ type: "multiselect", options });

// Isi pilihan dropdown; tambah atau ubah di sini
const IKAN_BUDIDAYA = ["Mas", "Nila", "Lele", "Gurami", "Patin", "Bawal", "Nilem"];
const IKAN_KONSUMSI = ["Nila", "Mas", "Lele", "Patin", "Gurami", "Tongkol", "Tuna", "Kembung", "Teri", "Udang"];
const TAHUN = Array.from({ length: new Date().getFullYear() - 1989 }, (_, i) => String(new Date().getFullYear() - i));
const HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const NAMA_KEC = KECAMATAN_PASAMAN.map((n) => n.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()));
const PEMASARAN = ["Pasaman", "Sumbar", "Sumut", "Riau", ...NAMA_KEC];
const ASAL_IKAN = [...NAMA_KEC, "Pasaman Barat", "Padang", "Sumatera Utara", "Riau"];
const PELATIHAN = ["CBIB", "CPIB"];

const jenisLaporan = (kode, label, judul, posisiKecamatan, columns) => ({
  kode,
  label,
  judul,
  judulResmi: judul[0],
  posisiKecamatan,
  pageSize: "f4",
  columns,
});

export const JENIS_LAPORAN_MAP = {
  pengolahan_ikan: jenisLaporan(
    "pengolahan_ikan",
    "Data Pengolahan Ikan (UPI/Poklahsar)",
    ["DATA INFORMASI PRODUKSI OLAHAN IKAN", "BIDANG PDSKP {periode}", "KABUPATEN PASAMAN"],
    3,
    [
      k("nama_upi", "NAMA UPI/POKLAHSAR", { required: true }),
      k("nama_pemilik", "NAMA PEMILIK", { required: true }),
      k("jenis_produk", "NAMA PRODUK OLAHAN"),
      k("alamat", "DESA/KELURAHAN", { type: "nagari" }),
      k("telepon", "NO. TELEPON", hp),
      k("tk_laki", "JUMLAH PEKERJA LAKI-LAKI", angka),
      k("tk_perempuan", "JUMLAH PEKERJA PEREMPUAN", angka),
      k("kapasitas_bahan_baku", "JUMLAH BAHAN BAKU YANG DIGUNAKAN (kg/bln)", angka),
      k("harga_bahan_baku", "HARGA BELI BAHAN BAKU (Rp/kg)", angka),
      k("kapasitas_produk", "PRODUKSI PER BULAN", angka),
      k("nilai_produksi", "HARGA JUAL PRODUKSI (Rp/kg)", angka),
      k("siklus_produksi", "SIKLUS PRODUKSI PER BULAN (Kali/bln)", angka),
      k("bantuan", "BANTUAN YANG PERNAH DITERIMA (JENIS BANTUAN)"),
      k("tahun_bantuan", "TAHUN DITERIMANYA BANTUAN", pilih(TAHUN)),
      k("ppl_nagari", "NAMA PPL NAGARI"),
    ]
  ),

  upr: jenisLaporan(
    "upr",
    "Data Informasi UPR (Unit Pembenihan Rakyat)",
    ["DATA INFORMASI UPR", "DINAS PERIKANAN DAN PANGAN", "KABUPATEN PASAMAN {periode}"],
    1,
    [
      k("nama_upr", "NAMA UPR", { required: true }),
      k("alamat_nagari", "NAGARI", { type: "nagari" }),
      k("tahun_berdiri", "TAHUN BERDIRI", pilih(TAHUN)),
      k("luas_lahan", "LUAS LAHAN UPR"),
      k("komoditas", "JENIS IKAN", banyak(IKAN_BUDIDAYA)),
      k("induk_jantan", "JUMLAH INDUK JANTAN", angka),
      k("ska_jantan", "APAKAH INDUK MEMILIKI SKA (Ya/Tidak)", pilih(["Ya", "Tidak"])),
      k("tahun_ska_jantan", "TAHUN PENERIMAAN SKA", pilih(TAHUN)),
      k("lembaga_ska_jantan", "NAMA LEMBAGA YANG MENGELUARKAN SKA"),
      k("induk_betina", "JUMLAH INDUK BETINA", angka),
      k("ska_betina", "APAKAH INDUK MEMILIKI SKA (Ya/Tidak) 2", pilih(["Ya", "Tidak"])),
      k("tahun_ska_betina", "TAHUN PENERIMAAN SKA 2", pilih(TAHUN)),
      k("lembaga_ska_betina", "NAMA LEMBAGA YANG MENGELUARKAN SKA 2"),
      k("produksi_ekor", "KAPASITAS PRODUKSI (ekor/bln)", angka),
      k("tujuan_pemasaran", "DAERAH PEMASARAN", banyak(PEMASARAN)),
      k("pelatihan", "PELATIHAN YANG PERNAH DIIKUTI", banyak(PELATIHAN)),
      k("bantuan", "JENIS BANTUAN YANG PERNAH DITERIMA"),
      ppl,
    ]
  ),

  stok_ikan: jenisLaporan(
    "stok_ikan",
    "Data Ketersediaan Stok Ikan (Toke & Cold Storage)",
    ["DATA KETERSEDIAAN STOK IKAN KABUPATEN PASAMAN", "{periode}"],
    1,
    [
      k("nama_toke", "NAMA PERUSAHAAN/TOKE", { required: true }),
      k("jenis_ikan", "JENIS IKAN", banyak(IKAN_BUDIDAYA)),
      k("kapasitas_ton", "KAPASITAS (TON)"),
      k("produksi_ton", "PRODUKSI (TON/bln)"),
      k("harga_ikan", "HARGA JUAL IKAN (Rp/Kg)"),
      ppl,
    ]
  ),

  informasi_pokdakan: jenisLaporan(
    "informasi_pokdakan",
    "Data Informasi Pokdakan",
    ["DATA INFORMASI POKDAKAN", "DINAS PERIKANAN DAN PANGAN", "KABUPATEN PASAMAN {periode}"],
    3,
    [
      k("nama_pokdakan", "NAMA POKDAKAN", { required: true }),
      k("nama_ketua", "KETUA/PEMILIK"),
      k("tahun_berdiri", "TAHUN BERDIRI", pilih(TAHUN)),
      k("alamat_nagari", "NAGARI", { type: "nagari" }),
      k("kapasitas", "KAPASITAS PRODUKSI"),
      k("tujuan_pemasaran", "DAERAH PEMASARAN", banyak(PEMASARAN)),
      k("luas_lahan", "LUAS LAHAN POKDAKAN"),
      k("pelatihan", "PELATIHAN YANG PERNAH DIIKUTI", banyak(PELATIHAN)),
      k("bantuan", "BANTUAN YANG PERNAH DITERIMA"),
      ppl,
    ]
  ),

  konsumsi_ikan: jenisLaporan(
    "konsumsi_ikan",
    "Data Penyedia Makanan Berbahan Ikan (AKI)",
    ["DATA INFORMASI PENYEDIA MAKANAN BERBAHAN IKAN", "{periode}", "KABUPATEN PASAMAN"],
    3,
    [
      k("jenis_ikan", "JENIS IKAN YANG DIGUNAKAN", banyak(IKAN_KONSUMSI)),
      k("nama_instansi", "NAMA INSTANSI (SPPG, LAPAS, LEMBAGA PENDIDIKAN, RUMAH MAKAN)", { required: true }),
      k("jenis_penyedia", "JENIS PENYEDIA MAKANAN", pilih(["Tetap", "Tidak Tetap"])),
      k("nagari", "DESA/KELURAHAN", { type: "nagari" }),
      k("alamat", "ALAMAT"),
      k("jumlah_ikan", "JUMLAH IKAN YANG DIGUNAKAN (Kg/Bln)", angka),
      k("harga_ikan", "HARGA IKAN YANG DIGUNAKAN (Rp/Kg)"),
      ppl,
    ]
  ),

  kelompok_pokdakan_upr: jenisLaporan(
    "kelompok_pokdakan_upr",
    "Data Kelompok Budidaya Perikanan dan Pengolahan Ikan",
    ["DATA KELOMPOK BUDIDAYA PERIKANAN DAN PENGOLAHAN IKAN", "DI KABUPATEN PASAMAN", "{periode}"],
    4,
    [
      k("nama_kelompok", "NAMA KELOMPOK", { required: true }),
      k("jenis_kelompok", "JENIS KEGIATAN", pilih(["PEMBUDIDAYAAN IKAN", "PEMBENIHAN IKAN", "PENGOLAHAN IKAN", "PEMASARAN IKAN"])),
      k("nama_ketua", "NAMA KETUA (PEMILIK) DAN ANGGOTA"),
      k("status_anggota", "STATUS", pilih(["Ketua/Pemilik", "Anggota"])),
      k("alamat_nagari", "NAGARI", { type: "nagari" }),
      k("alamat", "ALAMAT"),
      k("status_badan_hukum", "TELAH MEMILIKI KUSUKA", pilih(["SUDAH", "BELUM"])),
    ]
  ),

  pasar_ikan: {
    ...jenisLaporan(
      "pasar_ikan",
      "Data Informasi Pasar",
      ["DATA INFORMASI PASAR", "{periode}", "DINAS PERIKANAN DAN PANGAN", "PEMERINTAH KABUPATEN PASAMAN"],
      2,
      [
        k("kelompok_komoditas", "KELOMPOK KOMODITAS", pilih(["Ikan Air Tawar", "Ikan Laut", "Ikan Kering"])),
        k("jenis_ikan", "JENIS KOMODITAS"),
        k("lokasi_nagari", "DESA/KELURAHAN", { type: "nagari" }),
        k("nama_pasar", "NAMA PASAR", { required: true }),
        k("harga_rata", "RATA-RATA HARGA (Rp/Kg)", angka),
        k("terjual_kg", "RATA-RATA IKAN TERJUAL (Kg/Bulan)", angka),
        k("asal_ikan", "ASAL IKAN", banyak(ASAL_IKAN)),
        k("hari_pasar", "HARI PASAR", banyak(HARI)),
      ]
    ),
    tampilkanNamaPpl: true,
  },

  pedagang_ikan: jenisLaporan(
    "pedagang_ikan",
    "Daftar Nama Pedagang Ikan",
    ["DAFTAR NAMA PEDAGANG IKAN", "DI KABUPATEN PASAMAN", "{periode}"],
    null,
    [
      k("nama", "NAMA", { required: true }),
      k("alamat", "ALAMAT"),
      k("jenis_ikan", "JENIS IKAN YANG DIJUAL", { type: "multiselect", options: HARGA_IKAN_BAKU_LIST }),
      ppl,
    ]
  ),
};

// Data bulanan: dikosongkan saat "Salin Bulan Lalu" dan wajib diisi sebelum dikirim
const DATA_BULANAN = {
  pengolahan_ikan: ["tk_laki", "tk_perempuan", "kapasitas_bahan_baku", "harga_bahan_baku", "kapasitas_produk", "nilai_produksi", "siklus_produksi"],
  upr: ["induk_jantan", "induk_betina", "produksi_ekor", "tujuan_pemasaran"],
  stok_ikan: ["produksi_ton", "harga_ikan"],
  informasi_pokdakan: ["kapasitas", "tujuan_pemasaran"],
  konsumsi_ikan: ["jumlah_ikan", "harga_ikan"],
  pasar_ikan: ["harga_rata", "terjual_kg", "asal_ikan"],
};
Object.entries(DATA_BULANAN).forEach(([jenis, keys]) => {
  JENIS_LAPORAN_MAP[jenis].columns = JENIS_LAPORAN_MAP[jenis].columns.map((c) =>
    keys.includes(c.key) ? { ...c, bulanan: true } : c
  );
});
