import { newsImageLimit } from "@/lib/news";

export async function prepareNewsImage(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || !file.size || file.size > 16 * 1024 * 1024) throw new Error("Choose a JPEG, PNG, or WebP image under 16 MB.");
  const image = await createImageBitmap(file).catch(() => { throw new Error("This image could not be opened. Choose another file."); });
  try {
    if (file.size <= newsImageLimit) return file;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser could not resize the image.");
    for (const max of [1600, 1280, 960]) {
      const scale = Math.min(1, max / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
      if (blob?.type === "image/webp" && blob.size <= newsImageLimit) return new File([blob], `${file.name.replace(/\.[^.]+$/, "") || "image"}.webp`, { type: blob.type });
    }
    throw new Error("Could not resize this image. Choose a smaller file.");
  } finally {
    image.close();
  }
}
