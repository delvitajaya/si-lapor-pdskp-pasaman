// Daftar 62 nagari (Kepmendagri 300.2.2-2430 Tahun 2025).
// Kalau ada salah eja atau nagari baru, cukup ubah file ini.
export const NAGARI_PER_KECAMATAN = {
  "LUBUK SIKAPING": [
    "Tanjuang Baringin",
    "Tanjuang Baringin Utara",
    "Tanjuang Baringin Selatan",
    "Jambak",
    "Durian Tinggi",
    "Pauah",
    "Aia Manggih",
    "Aia Manggih Utara",
    "Aia Manggih Barat",
    "Aia Manggih Selatan",
    "Sundata",
    "Sundata Utara",
    "Sundata Selatan"
  ],
  "BONJOL": [
    "Ganggo Hilia",
    "Ganggo Mudiak",
    "Koto Kaciak",
    "Koto Kaciak Barat",
    "Limo Koto"
  ],
  "TIGO NAGARI": [
    "Binjai",
    "Ladang Panjang",
    "Ladang Panjang Barat",
    "Malampah",
    "Malampah Barat"
  ],
  "SIMPANG ALAHAN MATI": [
    "Alahan Mati",
    "Alahan Mati Hilia",
    "Simpang",
    "Simpang Utara"
  ],
  "PANTI": [
    "Panti",
    "Panti Selatan",
    "Panti Timur",
    "Panti Utara"
  ],
  "DUO KOTO": [
    "Cubadak",
    "Cubadak Barat",
    "Cubadak Tengah",
    "Cubadak Timur",
    "Simpang Tonang",
    "Simpang Tonang Selatan",
    "Simpang Tonang Utara"
  ],
  "RAO": [
    "Padang Mantinggi",
    "Padang Mantinggi Utara",
    "Taruang Taruang",
    "Taruang Taruang Selatan",
    "Taruang Taruang Utara"
  ],
  "RAO UTARA": [
    "Koto Nopan",
    "Koto Rajo",
    "Languang"
  ],
  "RAO SELATAN": [
    "Lansek Kadok",
    "Lansek Kadok Barat",
    "Lubuak Layang",
    "Tanjung Betung",
    "Tanjung Betung Timur",
    "Tanjung Betung Utara"
  ],
  "MAPAT TUNGGUL": [
    "Lubuak Gadang",
    "Muara Tais",
    "Muaro Tais Koto Gadang",
    "Pintu Padang"
  ],
  "MAPAT TUNGGUL SELATAN": [
    "Muaro Sungai Lolo",
    "Silayang"
  ],
  "PADANG GELUGUR": [
    "Bahagia Padang Gelugua",
    "Padang Gelugur",
    "Sitombol Padang Gelugua",
    "Sontang Cubadak"
  ]
};

// "nagari  jambak" -> "Jambak" bila ada di daftar kecamatan tersebut
export function cocokkanNagari(kecamatan, nilai) {
  const rapi = (v) => String(v ?? "").toLowerCase().replace(/^\s*nagari\s+/, "").replace(/\s+/g, " ").trim();
  return (NAGARI_PER_KECAMATAN[kecamatan] || []).find((n) => rapi(n) === rapi(nilai)) || nilai;
}
