export interface CompressOptions {
  maxDimension: number;
  quality: number;
  maxDataUrlBytes: number;
}

export const DOCTOR_PHOTO_PRESET: CompressOptions = {
  maxDimension: 320,
  quality: 0.78,
  maxDataUrlBytes: 42_000,
};

export const CLINIC_PHOTO_PRESET: CompressOptions = {
  maxDimension: 960,
  quality: 0.72,
  maxDataUrlBytes: 68_000, // ~50KB binary payload
};

export function isValidPhotoInput(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("data:image/")) return true;
  return /^https?:\/\/.+/i.test(trimmed);
}

/**
 * Resizes and compresses an uploaded image in-browser (~50KB max)
 * so Supabase/localStorage storage usage remains negligible.
 */
export async function compressImageFile(
  file: File,
  options: CompressOptions
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("कृपया केवल इमेज फ़ाइल (JPG, PNG, WebP) चुनें।");
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error("फ़ाइल 15 MB से कम होनी चाहिए।");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("इमेज लोड नहीं हो सकी।"));
      el.src = objectUrl;
    });

    const scale = Math.min(
      1,
      options.maxDimension /
        Math.max(img.naturalWidth || 1, img.naturalHeight || 1)
    );
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("ब्राउज़र कैनवास उपलब्ध नहीं है।");
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, width, height);

    let q = options.quality;
    let output = canvas.toDataURL("image/webp", q);
    if (!output.startsWith("data:image/webp")) {
      output = canvas.toDataURL("image/jpeg", q);
    }

    while (output.length > options.maxDataUrlBytes && q > 0.35) {
      q = Math.max(0.35, q - 0.12);
      const next = canvas.toDataURL("image/webp", q);
      output = next.startsWith("data:image/webp")
        ? next
        : canvas.toDataURL("image/jpeg", q);
    }

    return output;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
