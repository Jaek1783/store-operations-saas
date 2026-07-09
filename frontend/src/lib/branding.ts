const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

export const DEFAULT_LOGO = "/images/logo/logo.png";
export const DEFAULT_FAVICON = "/favicon.ico";

export type BrandingSettings = {
  console_name?: string;
  logo_url?: string | null;
  favicon_url?: string | null;
};

export async function fetchBranding(options?: { noStore?: boolean }): Promise<BrandingSettings> {
  try {
    const res = await fetch(`${API_URL}/api/settings`, {
      headers: { Accept: "application/json" },
      ...(options?.noStore ? { cache: "no-store" as const } : { next: { revalidate: 60 } }),
    });
    if (!res.ok) return {};
    const json = await res.json();
    return json.data ?? {};
  } catch {
    return {};
  }
}

export function resolveLogoUrl(settings: BrandingSettings): string {
  return settings.logo_url || DEFAULT_LOGO;
}

export function resolveFaviconUrl(settings: BrandingSettings): string {
  return settings.favicon_url || DEFAULT_FAVICON;
}
