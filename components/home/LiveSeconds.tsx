"use client";

import { useEffect, useState } from "react";

export function formatSeconds(ms: number) {
  return `${(ms / 1000).toFixed(1)} s`;
}

// Its own tiny component so the 100 ms tick re-renders one text node, not the whole loading view
export default function LiveSeconds({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, []);
  return <>{formatSeconds(now - since)}</>;
}
