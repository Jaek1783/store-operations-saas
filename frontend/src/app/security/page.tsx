"use client";

import { useEffect, useState } from "react";
import PageLayout from "@/components/layouts/PageLayout";
import { ErrorBanner, LoadingState, EmptyState, cardClass } from "@/components/ui";
import { fetchSites, type Site } from "@/lib/api";
import { getSslData } from "@/lib/constants";

function SslCard({ site, ssl }: { site: Site; ssl: Record<string, unknown> }) {
  const daysLeft = typeof ssl.days_left === "number" ? ssl.days_left : null;
  const statusLabel = !(ssl.enabled as boolean)
    ? "미적용"
    : !(ssl.valid as boolean)
      ? "오류"
      : daysLeft !== null && daysLeft <= 30
        ? "만료 임박"
        : "정상";

  const statusColor =
    statusLabel === "정상"
      ? "text-emerald-600 bg-emerald-50 dark:bg-emerald-950"
      : statusLabel === "만료 임박"
        ? "text-amber-600 bg-amber-50 dark:bg-amber-950"
        : "text-red-600 bg-red-50 dark:bg-red-950";

  return (
    <article className={cardClass}>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold text-slate-900 dark:text-white">{site.name}</h2>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColor}`}>
          {statusLabel}
        </span>
      </div>
      <dl className="grid gap-2 text-xs sm:grid-cols-2">
        <div>
          <dt className="text-slate-400">도메인</dt>
          <dd className="font-medium">{String(ssl.host ?? ssl.subject ?? "—")}</dd>
        </div>
        <div>
          <dt className="text-slate-400">발급 기관</dt>
          <dd className="font-medium">{String(ssl.issuer ?? "—")}</dd>
        </div>
        <div>
          <dt className="text-slate-400">만료일</dt>
          <dd className="font-medium">{String(ssl.expires_at ?? "—")}</dd>
        </div>
        <div>
          <dt className="text-slate-400">남은 기간</dt>
          <dd className="font-medium">{daysLeft !== null ? `${daysLeft}일` : "—"}</dd>
        </div>
      </dl>
    </article>
  );
}

export default function SecurityPage() {
  const [sites, setSites] = useState<Site[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSites()
      .then((r) => setSites(r.data))
      .catch((e) => setError(e instanceof Error ? e.message : "로드 실패"))
      .finally(() => setLoading(false));
  }, []);

  const sslSites = sites
    .map((site) => ({ site, ssl: getSslData(site.latest_metric?.errors?.data) }))
    .filter((item) => item.ssl !== null);

  const expiring = sslSites.filter(
    (item) => (item.ssl?.days_left as number) <= 30 && (item.ssl?.enabled as boolean)
  );

  return (
    <PageLayout title="보안·감사 관리" description="SSL 인증서와 사이트 보안 상태를 모니터링합니다.">
      <ErrorBanner error={error} />
      {loading ? (
        <LoadingState />
      ) : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <div className={cardClass}>
              <p className="text-xs text-slate-500">SSL 적용 사이트</p>
              <p className="text-2xl font-bold">{sslSites.filter((s) => s.ssl?.enabled).length}</p>
            </div>
            <div className={cardClass}>
              <p className="text-xs text-slate-500">만료 임박 (30일 이내)</p>
              <p className="text-2xl font-bold text-amber-600">{expiring.length}</p>
            </div>
            <div className={cardClass}>
              <p className="text-xs text-slate-500">HTTPS 미적용</p>
              <p className="text-2xl font-bold text-red-600">
                {sslSites.filter((s) => !s.ssl?.enabled).length}
              </p>
            </div>
          </div>

          {sslSites.length === 0 ? (
            <EmptyState message="SSL 점검 데이터가 없습니다. 프로젝트 관리에서 점검을 실행하세요." />
          ) : (
            <div className="space-y-4">
              {sslSites.map(({ site, ssl }) => (
                <SslCard key={site.id} site={site} ssl={ssl!} />
              ))}
            </div>
          )}
        </>
      )}
    </PageLayout>
  );
}
