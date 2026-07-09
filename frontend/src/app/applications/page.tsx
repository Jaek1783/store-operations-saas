"use client";

import { useEffect, useState } from "react";
import PageLayout from "@/components/layouts/PageLayout";
import { StatusDot, ErrorBanner, LoadingState, EmptyState, cardClass } from "@/components/ui";
import { fetchSites, type Site } from "@/lib/api";
import { STACK_LABELS, formatDate, scoreColor } from "@/lib/constants";

export default function ApplicationsPage() {
  const [sites, setSites] = useState<Site[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSites()
      .then((r) => setSites(r.data))
      .catch((e) => setError(e instanceof Error ? e.message : "로드 실패"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <PageLayout title="애플리케이션 관리" description="등록된 애플리케이션의 상태와 헬스체크를 관리합니다.">
      <ErrorBanner error={error} />
      {loading ? (
        <LoadingState />
      ) : sites.length === 0 ? (
        <EmptyState message="등록된 애플리케이션이 없습니다." />
      ) : (
        <div className="overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-slate-800">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 dark:border-slate-700 dark:bg-slate-900">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-slate-500">이름</th>
                <th className="px-4 py-3 text-left font-medium text-slate-500">스택</th>
                <th className="px-4 py-3 text-left font-medium text-slate-500">상태</th>
                <th className="px-4 py-3 text-left font-medium text-slate-500">종합 점수</th>
                <th className="px-4 py-3 text-left font-medium text-slate-500">마지막 점검</th>
              </tr>
            </thead>
            <tbody>
              {sites.map((site) => (
                <tr key={site.id} className="border-b border-slate-50 dark:border-slate-700">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900 dark:text-white">{site.name}</div>
                    <a href={site.url} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline">
                      {site.url}
                    </a>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    {site.stack ? STACK_LABELS[site.stack] : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-2">
                      <StatusDot status={site.status} />
                      {site.status}
                    </span>
                  </td>
                  <td className={`px-4 py-3 font-bold ${scoreColor(site.latest_metric?.overall_score)}`}>
                    {site.latest_metric?.overall_score ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(site.last_checked_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PageLayout>
  );
}
