import { invariant } from "../domain/ledger";
export async function readPhoto(file: File, original = false) {
  invariant(
    file.size <= 20 * 1024 * 1024 &&
      /^image\/(jpeg|png|webp|heic|heif|avif)$/i.test(file.type),
    "Image de 20 Mio maximum requise.",
  );
  const image = new Image(),
    url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode();
    if (original) return file.slice(0, file.size, file.type);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    invariant(ctx, "Compression indisponible.");
    for (const max of [1200, 900, 640]) {
      const ratio = Math.min(
        1,
        max / Math.max(image.naturalWidth, image.naturalHeight),
      );
      canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
      ctx.fillStyle = "#151515";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const photo = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.82),
      );
      if (photo && photo.size <= 512 * 1024) return photo;
    }
    throw new Error("Impossible de réduire la photo à 512 Kio.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const compressPhoto = (file: File) => readPhoto(file);
