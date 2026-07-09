export const STATUS_COLOR: Record<string, string> = {
  online: "bg-emerald-500",
  offline: "bg-red-500",
  degraded: "bg-amber-500",
  unknown: "bg-slate-400",
  good: "bg-emerald-500",
  warning: "bg-amber-500",
  error: "bg-red-500",
};

export const STACK_LABELS: Record<string, string> = {
  laravel: "Laravel",
  wordpress: "WordPress",
  nextjs: "Next.js",
  other: "기타",
};

export const SEVERITY_LABELS: Record<string, string> = {
  low: "낮음",
  medium: "보통",
  high: "높음",
  critical: "심각",
};

export const ROLE_LABELS: Record<string, string> = {
  admin: "관리자",
  operator: "운영자",
  viewer: "뷰어",
};

export function getSslData(
  data?: Record<string, unknown>
): Record<string, unknown> | null {
  if (!data || typeof data.ssl !== "object" || data.ssl === null) return null;
  return data.ssl as Record<string, unknown>;
}

export function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString("ko-KR");
}

export function formatDateShort(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("ko-KR");
}

export function scoreColor(score?: number | null) {
  if (score === undefined || score === null) return "text-slate-400";
  if (score >= 80) return "text-emerald-600";
  if (score >= 50) return "text-amber-600";
  return "text-red-600";
}

/** IPv4/IPv6 주소를 110.11.*.* 형식으로 마스킹 */
export function maskIpAddress(ip: string): string {
  const ipv4 = ip.match(/^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (ipv4) {
    return `${ipv4[1]}.${ipv4[2]}.*.*`;
  }

  if (ip.includes(":")) {
    const parts = ip.split(":");
    return `${parts.slice(0, 2).join(":")}:*:*:*:*:*:*:*`;
  }

  return ip.replace(/\d/g, "*");
}

export function maskIpsInText(text: string): string {
  return text.replace(
    /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d?\d)\b/g,
    (ip) => maskIpAddress(ip)
  );
}
