import { useEffect, useState } from "react";
import dayjs from "@/lib/time";

// Aktuelle Zeit, im Takt der Sekundengrenze - ein einfaches setInterval(1000)
// driftet und lässt auf der Uhr gelegentlich eine Sekunde aus.
export function useNow(tz) {
  const [now, setNow] = useState(() => dayjs().tz(tz));

  useEffect(() => {
    let timer;
    const tick = () => {
      setNow(dayjs().tz(tz));
      timer = setTimeout(tick, 1005 - (Date.now() % 1000));
    };
    tick();
    return () => clearTimeout(timer);
  }, [tz]);

  return now;
}
