"use client";

import { useCallback, useEffect, useState } from "react";
import PageLayout from "@/components/layouts/PageLayout";
import { ErrorBanner, LoadingState, EmptyState, cardClass } from "@/components/ui";
import {
  fetchNotifications, markNotificationRead,
  fetchNotificationRules, toggleNotificationRule,
  type AppNotification, type NotificationRule,
} from "@/lib/api";
import { formatDate } from "@/lib/constants";

const TYPE_COLORS: Record<string, string> = {
  alert: "border-red-200 bg-red-50 dark:bg-red-950",
  warning: "border-amber-200 bg-amber-50 dark:bg-amber-950",
  info: "border-blue-200 bg-blue-50 dark:bg-blue-950",
};

const RULE_LABELS: Record<string, string> = {
  ssl_expiry: "SSL 만료",
  site_offline: "사이트 오프라인",
  score_low: "점수 저하",
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [rules, setRules] = useState<NotificationRule[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [n, r] = await Promise.all([fetchNotifications(), fetchNotificationRules()]);
      setNotifications(n.data);
      setRules(r.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "로드 실패");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const unread = notifications.filter((n) => !n.read_at).length;

  return (
    <PageLayout title="알림·보고서 관리" description="시스템 알림과 알림 규칙을 관리합니다.">
      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <div className={cardClass}>
          <p className="text-xs text-slate-500">전체 알림</p>
          <p className="text-2xl font-bold">{notifications.length}</p>
        </div>
        <div className={cardClass}>
          <p className="text-xs text-slate-500">미읽음</p>
          <p className="text-2xl font-bold text-amber-600">{unread}</p>
        </div>
      </div>

      <section className="mb-8">
        <h2 className="mb-4 font-semibold text-slate-900 dark:text-white">알림 규칙</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {rules.map((rule) => (
            <div key={rule.id} className={cardClass}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{rule.name}</p>
                  <p className="text-xs text-slate-400">{RULE_LABELS[rule.type] ?? rule.type}</p>
                </div>
                <button
                  onClick={async () => {
                    await toggleNotificationRule(rule.id, !rule.enabled);
                    load();
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-medium ${rule.enabled ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}
                >
                  {rule.enabled ? "활성" : "비활성"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <ErrorBanner error={error} />
      {loading ? <LoadingState /> : notifications.length === 0 ? (
        <EmptyState message="알림이 없습니다. 사이트 점검 후 자동 알림이 생성됩니다." />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <article
              key={String(n.id)}
              className={`rounded-xl border p-4 ${TYPE_COLORS[n.type] ?? ""} ${!n.read_at ? "ring-2 ring-blue-200" : "opacity-70"}`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium text-slate-900 dark:text-white">{n.title}</h3>
                    {n.auto && <span className="text-xs text-slate-400">자동</span>}
                  </div>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{n.message}</p>
                  <p className="mt-1 text-xs text-slate-400">{formatDate(n.created_at)}</p>
                </div>
                {!n.read_at && !n.auto && typeof n.id === "number" && (
                  <button
                    onClick={async () => { await markNotificationRead(n.id as number); load(); }}
                    className="text-xs text-blue-600 hover:underline"
                  >
                    읽음
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </PageLayout>
  );
}
