// Bilder für die rechte Box landen als Data-URL im localStorage (ca. 5 MB
// gesamt). Ein einzelnes Handyfoto würde das sprengen, daher vorher verkleinern.
const MAX_EDGE = 1600;
const KEEP_ORIGINAL_BELOW = 200 * 1024; // kleine Dateien (Logos, SVG, GIF) unverändert lassen

const readAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Bild kann nicht gelesen werden"));
    img.src = src;
  });

export async function fileToStorableDataUrl(file) {
  const original = await readAsDataUrl(file);
  const img = await loadImage(original); // wirft bei Formaten, die der Browser nicht anzeigen kann
  if (file.size <= KEEP_ORIGINAL_BELOW || !img.naturalWidth) return original;

  const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  const resized = canvas.toDataURL("image/webp", 0.85);
  return resized.length < original.length ? resized : original;
}
