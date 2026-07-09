"use client";

import { useEffect } from "react";
import { fetchSettings } from "@/lib/api";
import { DEFAULT_FAVICON } from "@/lib/branding";

function mimeForUrl(url: string): string {
  if (url.endsWith(".ico")) return "image/x-icon";
  if (url.endsWith(".svg")) return "image/svg+xml";
  return "image/png";
}

function applyFavicon(href: string) {
  document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]').forEach((el) => el.remove());

  const icon = document.createElement("link");
  icon.rel = "icon";
  icon.href = href;
  icon.type = mimeForUrl(href);
  document.head.appendChild(icon);

  const apple = document.createElement("link");
  apple.rel = "apple-touch-icon";
  apple.href = href;
  document.head.appendChild(apple);
}

export default function FaviconSync() {
  useEffect(() => {
    const refresh = () => {
      fetchSettings()
        .then((res) => applyFavicon(res.data.favicon_url || DEFAULT_FAVICON))
        .catch(() => applyFavicon(DEFAULT_FAVICON));
    };

    refresh();
    window.addEventListener("branding-updated", refresh);
    return () => window.removeEventListener("branding-updated", refresh);
  }, []);

  return null;
}
