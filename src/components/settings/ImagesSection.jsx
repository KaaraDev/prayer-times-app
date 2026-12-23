import { Image as ImageIcon, Trash2, Upload } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { LAYOUTS } from "@/layouts";

const SUPPORTED = LAYOUTS.filter((l) => l.supportsImages);

export function ImagesSection({ settings, sidePanelImages }) {
  const { layout, sidePanelMode, setSidePanelMode } = settings;
  const { images, error, add, remove } = sidePanelImages;
  const enabled = sidePanelMode === "images";
  const isSupported = SUPPORTED.some((l) => l.id === layout);

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between gap-3">
        <div>
          <Label htmlFor="side-panel-images" className="text-slate-100">Eigene Bilder anzeigen</Label>
          <div className="mt-1 text-xs text-slate-400">Klassisch: statt der „Aktuell“-Box. Neue Moschee: in der Ansicht mit dem Kulturgebäude.</div>
        </div>
        <Switch id="side-panel-images" checked={enabled} onCheckedChange={(on) => setSidePanelMode(on ? "images" : "content")} />
      </div>

      {enabled && (
        <div className="mt-4">
          {!isSupported && (
            <p className="mb-3 text-xs text-amber-200">
              Nur sichtbar in den Layouts {SUPPORTED.map((l) => l.label).join(" und ")}.
            </p>
          )}
          <label
            htmlFor="side-panel-image-upload"
            className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 bg-white/5 p-4 text-sm text-slate-300 hover:bg-white/10 focus-within:outline-2 focus-within:outline-sky-400 cursor-pointer transition"
          >
            <Upload className="h-4 w-4" /> Bilder hochladen
            <input
              id="side-panel-image-upload"
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => {
                add(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
          {error && <p role="alert" className="mt-3 text-xs text-red-300">{error}</p>}

          {images.length > 0 ? (
            <div className="mt-3 grid grid-cols-3 gap-2">
              {images.map((img) => (
                <div key={img.id} className="relative group rounded-xl overflow-hidden border border-white/10 aspect-square">
                  <img src={img.src} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    aria-label="Bild löschen"
                    onClick={() => remove(img.id)}
                    className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition"
                  >
                    <Trash2 className="h-5 w-5 text-red-300" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 flex items-center gap-2 text-xs text-slate-400">
              <ImageIcon className="h-4 w-4" /> Noch keine Bilder hochgeladen.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
