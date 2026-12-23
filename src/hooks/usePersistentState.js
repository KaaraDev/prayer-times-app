import { useEffect, useState } from "react";
import { load, writeStorage } from "@/lib/storage";

// useState, das seinen Wert unter `key` im localStorage hält. `codec` (siehe
// lib/storage.js) muss außerhalb der Komponente definiert sein.
export function usePersistentState(key, codec, fallback) {
  const [value, setValue] = useState(() => load(key, codec, fallback));

  useEffect(() => {
    writeStorage(key, codec.serialize(value));
  }, [key, codec, value]);

  return [value, setValue];
}
