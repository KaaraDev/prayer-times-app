import { useState } from "react";
import { json, load, writeStorage } from "@/lib/storage";
import { fileToStorableDataUrl } from "@/lib/images";

const KEY = "prayer_side_panel_images";
const CODEC = json((images) => (Array.isArray(images) ? images.filter((i) => i?.id && i?.src) : []));

export function useSidePanelImages() {
  const [images, setImages] = useState(() => load(KEY, CODEC, []));
  const [error, setError] = useState(null);

  const add = async (fileList) => {
    setError(null);
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith("image/"));
    const results = await Promise.allSettled(files.map(fileToStorableDataUrl));
    const added = results
      .filter((r) => r.status === "fulfilled")
      .map((r) => ({ id: `${Date.now()}-${Math.random()}`, src: r.value }));

    // Nur übernehmen, was auch gespeichert werden kann - sonst wären die
    // Bilder nach dem nächsten Neustart kommentarlos verschwunden.
    let next = load(KEY, CODEC, []);
    let stored = 0;
    for (const image of added) {
      if (!writeStorage(KEY, CODEC.serialize([...next, image]))) break;
      next = [...next, image];
      stored++;
    }
    setImages(next);

    if (stored < added.length) {
      setError(`Speicher voll: ${added.length - stored} Bild(er) nicht übernommen. Bitte zuerst andere löschen.`);
    } else if (added.length < files.length) {
      setError(`${files.length - added.length} Datei(en) konnten nicht als Bild gelesen werden.`);
    }
  };

  const remove = (id) => {
    const next = images.filter((img) => img.id !== id);
    writeStorage(KEY, CODEC.serialize(next));
    setImages(next);
    setError(null);
  };

  return { images, error, add, remove };
}
