import { AuroraLayout } from "./AuroraLayout";
import { ClassicLayout } from "./ClassicLayout";
import { MihrabLayout } from "./MihrabLayout";
import { NeubauLayout } from "./NeubauLayout";

// Auswählbare Layouts (Gesamtstruktur der Oberfläche). Jedes Component bekommt
// nur `view` (siehe App.jsx). Ein neues Layout braucht nur einen Eintrag hier.
// Der erste Eintrag ist der Standard. ownColors: das Farbschema wirkt hier nicht.
export const LAYOUTS = [
  { id: "classic", label: "Klassisch", Component: ClassicLayout, supportsImages: true },
  { id: "neubau", label: "Neue Moschee", Component: NeubauLayout, supportsImages: true, ownColors: true },
  { id: "aurora", label: "Aurora", Component: AuroraLayout },
  { id: "mihrab", label: "Mihrab", Component: MihrabLayout },
];
