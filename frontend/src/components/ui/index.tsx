import { scoreColor } from "@/lib/constants";

export function StatCard({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: string | number;
  sub?: string;
  color?: string;
}) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-800">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${color ?? "text-slate-900 dark:text-white"}`}>
        {value}
      </p>
      {sub && <p className="mt-1 text-xs text-slate-400">{sub}</p>}
    </div>
  );
}

export function ScoreBadge({ score, label }: { score?: number; label: string }) {
  return (
    <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`text-xl font-bold ${scoreColor(score)}`}>
        {score !== undefined ? score : "—"}
      </p>
    </div>
  );
}

export function StatusDot({ status }: { status: string }) {
  const colors: Record<string, string> = {
    online: "bg-emerald-500",
    offline: "bg-red-500",
    degraded: "bg-amber-500",
    open: "bg-red-500",
    investigating: "bg-amber-500",
    resolved: "bg-emerald-500",
    success: "bg-emerald-500",
    failed: "bg-red-500",
    scheduled: "bg-blue-500",
  };
  return (
    <span
      className={`inline-block h-2.5 w-2.5 rounded-full ${colors[status] ?? "bg-slate-400"}`}
    />
  );
}

export function ErrorBanner({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
      {error}
    </p>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-2xl bg-white p-12 text-center shadow-xl dark:bg-slate-800">
      <p className="text-slate-500">{message}</p>
    </div>
  );
}

export function LoadingState() {
  return <p className="text-slate-500">불러오는 중...</p>;
}

export const inputClass =
  "mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-600 dark:bg-slate-900";

export const btnPrimary =
  "rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 dark:bg-white dark:text-slate-900";

export const btnSecondary =
  "rounded-lg border border-slate-200 px-4 py-2 text-sm hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-900";

export const btnDanger =
  "rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50";

export const cardClass = "rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-800";
