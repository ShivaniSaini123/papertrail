"use client";

import { useEffect, useState } from "react";
import { formatHistoryTime } from "@/lib/history";

// Shows a history timestamp in the viewer's own timezone.
// The server does not know that timezone, so the first render (server and
// browser alike) shows UTC; after the page loads it switches to local time.
// This avoids a mismatch between the server HTML and the browser.
export default function LocalTime({ iso, className }: { iso: string; className?: string }) {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  return (
    <time dateTime={iso} className={className}>
      {isClient ? formatHistoryTime(iso) : `${formatHistoryTime(iso, "UTC")} UTC`}
    </time>
  );
}
