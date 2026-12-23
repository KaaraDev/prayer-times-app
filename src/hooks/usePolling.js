import { useEffect } from "react";

// Ruft `task(signal)` sofort und danach regelmäßig auf - nie überlappend, und
// nach einem Fehler früher als sonst. `task` muss stabil sein (Modulfunktion
// oder useCallback); ändert es sich, startet das Polling neu.
export function usePolling(task, { intervalMs, retryMs }) {
  useEffect(() => {
    const controller = new AbortController();
    let timer;

    const run = async () => {
      let delay = intervalMs;
      try {
        await task(controller.signal);
      } catch (e) {
        if (controller.signal.aborted) return;
        console.warn("Laden fehlgeschlagen, neuer Versuch folgt:", e);
        delay = retryMs;
      }
      if (!controller.signal.aborted) timer = setTimeout(run, delay);
    };

    run();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [task, intervalMs, retryMs]);
}
