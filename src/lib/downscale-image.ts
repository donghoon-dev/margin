/**
 * Client-side downscaler for ephemeral OCR (ADR 0003):
 * Resizes book photos / screenshots to ≤1280px JPEG ≤900KB in memory and converts to base64.
 * No image is ever uploaded to cloud storage.
 */
export const OCR_MAX_EDGE = 1280;
export const OCR_MAX_BYTES = 900 * 1024;

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error("이미지를 읽지 못했어요."));
    reader.readAsDataURL(blob);
  });
}

export async function downscaleImageForOcr(
  file: File,
): Promise<{ mimeType: string; base64: string }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    if (file.size <= OCR_MAX_BYTES) {
      return {
        mimeType: file.type || "image/jpeg",
        base64: await blobToBase64(file),
      };
    }
    throw new Error("이 브라우저에서 처리할 수 없는 이미지 형식이에요. JPEG나 PNG 스크린샷으로 시도해 주세요.");
  }

  try {
    const scale = Math.min(1, OCR_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("브라우저 캔버스를 사용할 수 없어요.");
    ctx.drawImage(bitmap, 0, 0, width, height);

    for (const quality of [0.85, 0.7, 0.55]) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality),
      );
      if (blob && blob.size <= OCR_MAX_BYTES) {
        return {
          mimeType: "image/jpeg",
          base64: await blobToBase64(blob),
        };
      }
    }
    throw new Error("이미지 용량이 너무 커서 압축하지 못했어요.");
  } finally {
    bitmap.close();
  }
}
