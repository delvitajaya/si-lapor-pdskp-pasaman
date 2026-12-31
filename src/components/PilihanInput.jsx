import { useState } from "react";

const LAINNYA = "__lainnya__";
const sama = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
const bersih = (v) => (v === undefined || v === null || String(v).trim() === "-" ? "" : String(v));
const kotak = "w-full rounded-xl border border-slate-300 bg-white px-3 text-sm";

// Dropdown satu pilihan + "Lainnya (ketik sendiri)"
export function PilihanSatu({ value, options = [], onChange, awalan = "" }) {
  const nilai = bersih(value);
  const cocok = options.find((o) => sama(o, nilai));
  const [ketik, setKetik] = useState(false);
  const lain = ketik || (nilai !== "" && !cocok);
  return (
    <div className="min-w-[180px] space-y-1">
      <select
        className={`${kotak} font-semibold`}
        value={lain ? LAINNYA : cocok || ""}
        onChange={(e) => {
          const v = e.target.value;
          setKetik(v === LAINNYA);
          onChange(v === LAINNYA ? "" : v);
        }}
      >
        <option value="">-- Pilih --</option>
        {options.map((o) => (
          <option key={o} value={o}>{awalan + o}</option>
        ))}
        <option value={LAINNYA}>Lainnya (ketik sendiri)</option>
      </select>
      {lain && (
        <input className={kotak} placeholder="Ketik di sini" value={nilai} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

// Memecah "Senin, Kamis" menjadi pilihan yang ada dan sisanya (ketikan sendiri)
function urai(nilai, options) {
  let sisa = bersih(nilai);
  const dipilih = [];
  options
    .filter((o) => o.includes(","))
    .forEach((o) => {
      if (sisa.includes(o)) {
        dipilih.push(o);
        sisa = sisa.replace(o, "");
      }
    });
  const lain = [];
  sisa
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
    .forEach((p) => {
      const o = options.find((x) => sama(x, p));
      if (o) dipilih.push(o);
      else lain.push(p);
    });
  return { dipilih, lain: lain.join(", ") };
}

// Daftar centang (boleh lebih dari satu) + "Lainnya (ketik sendiri)"
export function PilihanBanyak({ value, options = [], onChange }) {
  const awal = urai(value, options);
  const [buka, setBuka] = useState(false);
  const [adaLain, setAdaLain] = useState(awal.lain !== "");
  const [teks, setTeks] = useState(awal.lain);
  const { dipilih } = awal;

  const simpan = (pilihan, tambahan) =>
    onChange([...options.filter((o) => pilihan.includes(o)), tambahan.trim()].filter(Boolean).join(", "));

  return (
    <div className="min-w-[200px] space-y-1">
      <button type="button" onClick={() => setBuka(!buka)} className={`${kotak} py-2 text-left font-semibold`}>
        {bersih(value) || "-- Pilih (boleh lebih dari satu) --"} {buka ? "▲" : "▼"}
      </button>
      {buka && (
        <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-300 bg-white p-1">
          {options.map((o) => (
            <label key={o} className="flex min-h-[44px] items-center gap-3 px-2 text-sm">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={dipilih.includes(o)}
                onChange={(e) =>
                  simpan(e.target.checked ? [...dipilih, o] : dipilih.filter((x) => x !== o), teks)
                }
              />
              {o}
            </label>
          ))}
          <label className="flex min-h-[44px] items-center gap-3 px-2 text-sm font-semibold">
            <input
              type="checkbox"
              className="h-5 w-5"
              checked={adaLain}
              onChange={(e) => {
                setAdaLain(e.target.checked);
                if (!e.target.checked) {
                  setTeks("");
                  simpan(dipilih, "");
                }
              }}
            />
            Lainnya (ketik sendiri)
          </label>
          <button type="button" onClick={() => setBuka(false)} className="w-full rounded-xl bg-[#0369A1] text-sm font-bold text-white">
            Selesai
          </button>
        </div>
      )}
      {adaLain && (
        <input
          className={kotak}
          placeholder="Ketik di sini"
          value={teks}
          onChange={(e) => {
            setTeks(e.target.value);
            simpan(dipilih, e.target.value);
          }}
        />
      )}
    </div>
  );
}
