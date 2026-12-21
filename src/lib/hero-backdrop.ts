const shades = [
  { direction: "to bottom", stops: [[0, 0.2], [0.72, 0.45], [1, 1]] },
  { direction: "to right", stops: [[0, 0.9], [0.5, 0], [1, 0]] },
] as const;

const shadeColor = (color: string, opacity: number) =>
  `color-mix(in srgb, ${color} ${opacity * 100}%, transparent)`;

export const webHeroShade = shades.map(({ direction, stops }) =>
  `linear-gradient(${direction}, ${stops.map(([position, opacity]) =>
    `${shadeColor("var(--bg-main)", opacity)} ${position * 100}%`).join(", ")})`
).reverse().join(", ");

export function createHeroBackdropSampler(image: HTMLImageElement, width: number, height: number) {
  if (!image.naturalWidth || !width || !height) return;

  const canvas = document.createElement("canvas");
  canvas.width = Math.min(320, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height * canvas.width / width));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return;

  const scale = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
  const imageWidth = image.naturalWidth * scale;
  context.drawImage(image, (canvas.width - imageWidth) / 2, 0, imageWidth, image.naturalHeight * scale);

  const color = getComputedStyle(document.documentElement).getPropertyValue("--bg-main").trim();
  for (const { direction, stops } of shades) {
    const gradient = direction === "to bottom"
      ? context.createLinearGradient(0, 0, 0, canvas.height)
      : context.createLinearGradient(0, 0, canvas.width, 0);
    for (const [position, opacity] of stops) gradient.addColorStop(position, shadeColor(color, opacity));
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }

  return (area: DOMRect, backdrop: DOMRect) => {
    const x = Math.max(0, Math.floor((area.left - backdrop.left) * canvas.width / width));
    const y = Math.max(0, Math.floor((area.top - backdrop.top) * canvas.height / height));
    const right = Math.min(canvas.width, Math.ceil((area.right - backdrop.left) * canvas.width / width));
    const bottom = Math.min(canvas.height, Math.ceil((area.bottom - backdrop.top) * canvas.height / height));
    if (right <= x || bottom <= y) return "light";

    const { data } = context.getImageData(x, y, right - x, bottom - y);
    let luminance = 0;
    for (let index = 0; index < data.length; index += 4) {
      luminance += 0.2126 * linearize(data[index]) + 0.7152 * linearize(data[index + 1]) + 0.0722 * linearize(data[index + 2]);
    }
    return luminance / (data.length / 4) > 0.19 ? "dark" : "light";
  };
}

export function getHeroLogoEdge(image: HTMLImageElement): "light" | "dark" | "mixed" {
  if (!image.naturalWidth || !image.naturalHeight) return "mixed";

  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 96 / Math.max(image.naturalWidth, image.naturalHeight));
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) return "mixed";

  try {
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let darkPixels = 0;
    let lightPixels = 0;
    for (let index = 0; index < data.length; index += 4) {
      if (data[index + 3] < 160) continue;
      const luminance = 0.2126 * linearize(data[index]) + 0.7152 * linearize(data[index + 1]) + 0.0722 * linearize(data[index + 2]);
      if (luminance < 0.2) darkPixels++;
      else lightPixels++;
    }
    const total = darkPixels + lightPixels;
    if (darkPixels > total * 0.67) return "light";
    if (lightPixels > total * 0.67) return "dark";
  } catch {
    return "mixed";
  }
  return "mixed";
}

function linearize(channel: number) {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}
