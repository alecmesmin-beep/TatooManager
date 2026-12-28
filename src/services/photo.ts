import { invariant } from "../domain/ledger";
export async function readPhoto(file: File, original = false, detail = false) {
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
    for (const max of detail ? [2400, 1920, 1600, 1200] : [1200, 900, 640]) {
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
        canvas.toBlob(resolve, "image/jpeg", detail ? 0.9 : 0.82),
      );
      if (photo && photo.size <= (detail ? 2048 : 512) * 1024) return photo;
    }
    throw new Error(
      detail
        ? "Impossible de réduire la photo à 2 Mio."
        : "Impossible de réduire la photo à 512 Kio.",
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const compressPhoto = (file: File) => readPhoto(file);

// Décodage et réencodage avant toute transaction, sans conserver le nom ni les EXIF.
export async function tattooPhoto(
  file: File | null,
  id: string,
  owner?: string,
) {
  if (!file) return;
  const photo = await readPhoto(file, false, true);
  return {
    id,
    kind: "PHOTO" as const,
    at: new Date().toISOString(),
    file: photo,
    originalType: photo.type,
    ...(owner === "SELF" ? { subject: "SELF" as const } : { clientId: owner }),
  };
}
