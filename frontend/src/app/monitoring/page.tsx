"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PageLayout from "@/components/layouts/PageLayout";
import { ErrorBanner, LoadingState, EmptyState, StatusDot, cardClass } from "@/components/ui";
import {
  fetchSites,
  fetchSiteLogs,
  dismissSiteLogItem,
  type Site,
  type SiteLogs,
  type SiteLogSection,
  type SiteLogItem,
} from "@/lib/api";
import { STACK_LABELS, formatDate, maskIpsInText } from "@/lib/constants";

const SECTION_STATUS: Record<string, string> = {
  ok: "border-emerald-200 bg-emerald-50/50 dark:border-emerald-900 dark:bg-emerald-950/30",
  warning: "border-amber-200 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/30",
  error: "border-red-300 bg-red-50/80 dark:border-red-900 dark:bg-red-950/40",
  unavailable: "border-slate-200 bg-slate-50/50 dark:border-slate-700 dark:bg-slate-900/30",
};

const SECTION_BADGE: Record<string, string> = {
  ok: "text-emerald-700 dark:text-emerald-300",
  warning: "text-amber-700 dark:text-amber-300",
  error: "text-red-700 dark:text-red-300",
  unavailable: "text-slate-500",
};

const RESOLVABLE_SECTIONS = new Set(["error_logs", "client_errors"]);

const btnResolve =
  "shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm text-white hover:bg-emerald-500 disabled:opacity-50";

type DismissPayload = {
  section: "error_logs" | "client_errors";
  fingerprint: string;
  title: string;
  description?: string | null;
  occurred_at?: string | null;
};

function ResolveButton({ onResolve, resolving }: { onResolve: () => void; resolving: boolean }) {
  return (
    <button type="button" onClick={onResolve} disabled={resolving} className={btnResolve}>
      {resolving ? "처리 중..." : "해결"}
    </button>
  );
}

function LogItemRow({
  sectionKey,
  item,
  onDismiss,
  resolvingKey,
}: {
  sectionKey: string;
  item: SiteLogItem;
  onDismiss: (payload: DismissPayload) => void;
  resolvingKey: string | null;
}) {
  const canResolve = RESOLVABLE_SECTIONS.has(sectionKey) && !!item.fingerprint;
  const resolveKey = item.fingerprint ? `${sectionKey}:${item.fingerprint}` : "";
  const isResolving = resolvingKey === resolveKey;

  const handleResolve = () => {
    if (!item.fingerprint || !RESOLVABLE_SECTIONS.has(sectionKey)) return;

    const title =
      item.title ||
      (typeof item.value === "string" ? item.value.split("\n")[0] : "로그 에러");

    onDismiss({
      section: sectionKey as "error_logs" | "client_errors",
      fingerprint: item.fingerprint,
      title: title.slice(0, 255),
      description: item.description ?? (typeof item.value === "string" ? item.value : null),
      occurred_at: item.occurred_at ?? null,
    });
  };

  if (item.type === "server_error" && typeof item.value === "string") {
    return (
      <div className="rounded-lg border border-red-200 bg-white/80 px-3 py-2 dark:border-red-900/50 dark:bg-slate-900/60">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-red-600 dark:text-red-400">{item.label}</p>
            <p className="mt-1 break-all font-mono text-xs text-red-900 dark:text-red-200">{maskIpsInText(item.value)}</p>
            {item.occurred_at && (
              <p className="mt-1 text-xs text-red-600/80">발생 {formatDate(item.occurred_at)}</p>
            )}
          </div>
          {canResolve && <ResolveButton onResolve={handleResolve} resolving={isResolving} />}
        </div>
      </div>
    );
  }

  if (item.type === "client_error_dismissed") {
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 dark:border-slate-700 dark:bg-slate-900/60">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="font-medium text-slate-600 dark:text-slate-300">{item.label}</p>
              <span className="rounded bg-slate-200 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                해결됨
              </span>
            </div>
            <p className="mt-1 whitespace-pre-wrap break-all text-sm text-slate-600 dark:text-slate-400">
              {maskIpsInText(String(item.value))}
            </p>
            {item.occurred_at && (
              <p className="mt-1 text-xs text-slate-500">발생 {formatDate(item.occurred_at)}</p>
            )}
            {item.stack && (
              <pre className="mt-2 max-h-32 overflow-y-auto rounded bg-slate-950/5 p-2 font-mono text-xs text-slate-600 dark:bg-black/30 dark:text-slate-400">
                {item.stack}
              </pre>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (item.type === "client_error") {
    return (
      <div className="rounded-lg border border-red-200 bg-white/80 px-3 py-2 dark:border-red-900/50 dark:bg-slate-900/60">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-medium text-red-700 dark:text-red-300">{item.label}</p>
            <p className="mt-1 whitespace-pre-wrap break-all text-sm text-red-900 dark:text-red-200">{maskIpsInText(String(item.value))}</p>
            {item.occurred_at && (
              <p className="mt-1 text-xs text-red-600/80">발생 {formatDate(item.occurred_at)}</p>
            )}
            {item.stack && (
              <pre className="mt-2 max-h-32 overflow-y-auto rounded bg-red-950/5 p-2 font-mono text-xs text-red-800 dark:bg-black/30 dark:text-red-300">
                {item.stack}
              </pre>
            )}
          </div>
          {canResolve && <ResolveButton onResolve={handleResolve} resolving={isResolving} />}
        </div>
      </div>
    );
  }

  if (item.type === "issue") {
    return (
      <p className="rounded-lg bg-white/60 px-3 py-2 text-sm text-slate-700 dark:bg-slate-900/60 dark:text-slate-300">
        • {item.value}
      </p>
    );
  }

  return (
    <div className="flex items-baseline justify-between gap-4 text-sm">
      <span className="text-slate-500">{item.label}</span>
      <span className="font-medium text-slate-900 dark:text-white">{item.value}</span>
    </div>
  );
}

function LogSection({
  section,
  expanded,
  onToggle,
  onDismiss,
  resolvingKey,
}: {
  section: SiteLogSection;
  expanded: boolean;
  onToggle: () => void;
  onDismiss: (payload: DismissPayload) => void;
  resolvingKey: string | null;
}) {
  const isError = section.status === "error";
  const hasDismissedItems = section.items.some((item) => item.type === "client_error_dismissed");
  const isOpen = isError || expanded;
  const displaySummary =
    section.status === "ok" && !isOpen && !hasDismissedItems ? "이상 없음" : section.summary;

  return (
    <section className={`rounded-xl border p-4 ${SECTION_STATUS[section.status] ?? SECTION_STATUS.unavailable}`}>
      {isError ? (
        <div className="mb-3">
          <h3 className="font-semibold text-slate-900 dark:text-white">{section.title}</h3>
          <p className={`mt-0.5 text-sm ${SECTION_BADGE[section.status] ?? SECTION_BADGE.unavailable}`}>
            {section.summary}
          </p>
        </div>
      ) : (
        <button
          type="button"
          onClick={onToggle}
          className="mb-3 flex w-full items-start justify-between gap-3 text-left"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-slate-900 dark:text-white">{section.title}</h3>
              <span className="text-xs text-slate-400">{isOpen ? "▲" : "▼"}</span>
            </div>
            <p className={`mt-0.5 text-sm ${SECTION_BADGE[section.status] ?? SECTION_BADGE.unavailable}`}>
              {displaySummary}
            </p>
          </div>
        </button>
      )}

      {isOpen && (
        section.items.length === 0 ? (
          <p className="text-sm text-slate-400">표시할 항목이 없습니다.</p>
        ) : (
          <div className="space-y-3">
            {section.items.map((item, idx) => (
              <LogItemRow
                key={`${section.key}-${item.fingerprint ?? idx}`}
                sectionKey={section.key}
                item={item}
                onDismiss={onDismiss}
                resolvingKey={resolvingKey}
              />
            ))}
          </div>
        )
      )}
    </section>
  );
}

export default function MonitoringPage() {
  const router = useRouter();
  const [sites, setSites] = useState<Site[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [logs, setLogs] = useState<SiteLogs | null>(null);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [loadingSites, setLoadingSites] = useState(true);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [resolvingKey, setResolvingKey] = useState<string | null>(null);

  const loadSites = useCallback(async () => {
    setLoadingSites(true);
    try {
      const res = await fetchSites();
      setSites(res.data);
      setSelectedId((prev) => prev ?? res.data[0]?.id ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "사이트 목록 로드 실패");
    } finally {
      setLoadingSites(false);
    }
  }, []);

  const loadLogs = useCallback(async (siteId: number) => {
    setLoadingLogs(true);
    setError(null);
    try {
      const res = await fetchSiteLogs(siteId);
      setLogs(res.data);
      setExpandedSections(
        Object.fromEntries(
          res.data.sections.map((section) => [section.key, section.status !== "ok"])
        )
      );
    } catch (e) {
      setLogs(null);
      setError(e instanceof Error ? e.message : "로그 조회 실패");
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  const handleDismiss = useCallback(
    async (payload: DismissPayload) => {
      if (selectedId === null) return;

      const key = `${payload.section}:${payload.fingerprint}`;
      setResolvingKey(key);
      setError(null);

      try {
        await dismissSiteLogItem(selectedId, payload);
        router.push("/incidents");
      } catch (e) {
        setError(e instanceof Error ? e.message : "해결 처리 실패");
        setResolvingKey(null);
      }
    },
    [selectedId, router]
  );

  const toggleSection = (key: string) => {
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    loadSites();
  }, [loadSites]);

  useEffect(() => {
    if (selectedId !== null) {
      loadLogs(selectedId);
    }
  }, [selectedId, loadLogs]);

  const selectedSite = sites.find((s) => s.id === selectedId);

  return (
    <PageLayout title="로그 및 장애관리" description="사이트별 로그·에러를 확인하고 해결 이력으로 이동합니다.">
      <ErrorBanner error={error} />

      {loadingSites ? (
        <LoadingState />
      ) : sites.length === 0 ? (
        <EmptyState message="등록된 사이트가 없습니다. 프로젝트 관리에서 사이트를 등록하세요." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <aside className={cardClass}>
            <h2 className="mb-3 text-sm font-semibold text-slate-500">사이트 목록</h2>
            <ul className="space-y-1">
              {sites.map((site) => {
                const active = site.id === selectedId;
                return (
                  <li key={site.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(site.id)}
                      className={`w-full rounded-lg px-3 py-2.5 text-left transition ${
                        active
                          ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                          : "hover:bg-slate-50 dark:hover:bg-slate-900"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <StatusDot status={site.status} />
                        <span className="truncate font-medium">{site.name}</span>
                      </div>
                      <div className={`mt-1 flex items-center gap-2 text-xs ${active ? "opacity-80" : "text-slate-400"}`}>
                        {site.stack && <span>{STACK_LABELS[site.stack]}</span>}
                        {site.agent_url && site.has_api_token && <span>에이전트</span>}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          <div className="min-w-0">
            {selectedSite && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{selectedSite.name}</h2>
                  <p className="text-sm text-slate-500">
                    {selectedSite.url}
                    {logs?.fetched_at && ` · 조회 ${formatDate(logs.fetched_at)}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => selectedId && loadLogs(selectedId)}
                  disabled={loadingLogs}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:hover:bg-slate-900"
                >
                  {loadingLogs ? "조회 중..." : "새로고침"}
                </button>
              </div>
            )}

            {loadingLogs && !logs ? (
              <LoadingState />
            ) : logs ? (
              <div className="space-y-4">
                {logs.sections.map((section) => (
                  <LogSection
                    key={section.key}
                    section={section}
                    expanded={expandedSections[section.key] ?? section.status !== "ok"}
                    onToggle={() => toggleSection(section.key)}
                    onDismiss={handleDismiss}
                    resolvingKey={resolvingKey}
                  />
                ))}
              </div>
            ) : (
              <EmptyState message="사이트를 선택하면 로그가 표시됩니다." />
            )}
          </div>
        </div>
      )}
    </PageLayout>
  );
}
