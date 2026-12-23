import { useCallback, useState } from "react";
import { FALLBACK_QUOTE, LOADING_QUOTE, fetchRandomQuote } from "@/lib/quotes";
import { usePolling } from "./usePolling";

const POLLING = { intervalMs: 10 * 60 * 1000, retryMs: 60 * 1000 };

// Wechselnder Koranvers/Hadith { text, ref }. Bei Netzausfall bleibt der letzte stehen.
export function useQuote() {
  const [quote, setQuote] = useState(LOADING_QUOTE);

  const load = useCallback(async (signal) => {
    try {
      setQuote(await fetchRandomQuote(signal));
    } catch (e) {
      if (!signal.aborted) setQuote((prev) => (prev === LOADING_QUOTE ? FALLBACK_QUOTE : prev));
      throw e;
    }
  }, []);

  usePolling(load, POLLING);
  return quote;
}
