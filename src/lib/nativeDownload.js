import { Capacitor } from "@capacitor/core";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { toast } from "sonner";

function arrayBufferToBase64(buffer) {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

export async function downloadFileUniversal(arrayBuffer, filename, mimeType = "application/pdf") {
  if (!Capacitor.isNativePlatform()) {
    const blob = new Blob([arrayBuffer], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return;
  }

  try {
    const base64Data = arrayBufferToBase64(arrayBuffer);
    const saved = await Filesystem.writeFile({
      path: filename,
      data: base64Data,
      directory: Directory.Documents,
      recursive: true,
    });

    toast.success(`File "${filename}" tersimpan di folder Dokumen HP!`);
    await Share.share({
      title: filename,
      text: `Dokumen Resmi PENA PDS Pasaman: ${filename}`,
      url: saved.uri,
      dialogTitle: "Buka atau Bagikan Dokumen",
    });
  } catch (err) {
    toast.error("Gagal menyimpan dokumen di HP: " + (err?.message || "Periksa izin penyimpanan"));
  }
}
