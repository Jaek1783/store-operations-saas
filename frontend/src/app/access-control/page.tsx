"use client";

import { useCallback, useEffect, useState } from "react";
import PageLayout from "@/components/layouts/PageLayout";
import { ErrorBanner, LoadingState, EmptyState, StatusDot, cardClass } from "@/components/ui";
import {
  createSiteAccessIp,
  deleteSiteAccessIp,
  fetchSiteAccess,
  fetchSites,
  purgeSiteForeignIpLogs,
  updateSiteAccessIpPolicy,
  updateSiteAccessPolicy,
  type RegisteredSiteIp,
  type Site,
  type SiteAccessData,
} from "@/lib/api";
import { STACK_LABELS } from "@/lib/constants";

const inputClass =
  "mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900";

function isValidAccessPolicy(
  value: SiteAccessData["policy"] | undefined
): value is SiteAccessData["policy"] {
  return (
    !!value &&
    (value.country_mode === "all" || value.country_mode === "kr_only") &&
    Array.isArray(value.registered_ips)
  );
}

export default function AccessControlPage() {
  const [sites, setSites] = useState<Site[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [access, setAccess] = useState<SiteAccessData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingSites, setLoadingSites] = useState(true);
  const [loadingAccess, setLoadingAccess] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    ip_address: "",
    nickname: "",
    exclude_from_views: false,
    block_access: false,
  });
  const [submittingIp, setSubmittingIp] = useState(false);
  const [updatingIpId, setUpdatingIpId] = useState<number | null>(null);
  const [purgingForeign, setPurgingForeign] = useState(false);

  const loadSites = useCallback(async () => {
    setLoadingSites(true);
    try {
      const res = await fetchSites();
      const connected = res.data.filter((s) => s.agent_url && s.has_api_token);
      setSites(connected);
      setSelectedId((prev) => prev ?? connected[0]?.id ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "사이트 목록 로드 실패");
    } finally {
      setLoadingSites(false);
    }
  }, []);

  const loadAccess = useCallback(async (siteId: number) => {
    setLoadingAccess(true);
    setError(null);
    try {
      const res = await fetchSiteAccess(siteId);
      setAccess(res.data);
    } catch (e) {
      setAccess(null);
      setError(e instanceof Error ? e.message : "접근 정책 조회 실패");
    } finally {
      setLoadingAccess(false);
    }
  }, []);

  useEffect(() => {
    loadSites();
  }, [loadSites]);

  useEffect(() => {
    if (selectedId !== null) {
      loadAccess(selectedId);
    }
  }, [selectedId, loadAccess]);

  const handleCountryMode = async (country_mode: "all" | "kr_only") => {
    if (selectedId === null || !access) return;
    setSavingPolicy(true);
    setError(null);
    try {
      const res = await updateSiteAccessPolicy(selectedId, { country_mode });
      setAccess({ ...access, policy: res.data });
    } catch (e) {
      setError(e instanceof Error ? e.message : "국가 정책 저장 실패");
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleShowFullIp = async (show_full_ip: boolean) => {
    if (selectedId === null || !access) return;
    setSavingPolicy(true);
    setError(null);
    try {
      const res = await updateSiteAccessPolicy(selectedId, { show_full_ip });
      setAccess({ ...access, policy: res.data });
    } catch (e) {
      setError(e instanceof Error ? e.message : "IP 표시 설정 저장 실패");
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleCreateIp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedId === null) return;
    setSubmittingIp(true);
    setError(null);
    try {
      await createSiteAccessIp(selectedId, form);
      setForm({ ip_address: "", nickname: "", exclude_from_views: false, block_access: false });
      setShowForm(false);
      await loadAccess(selectedId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "IP 등록 실패");
    } finally {
      setSubmittingIp(false);
    }
  };

  const handleTogglePolicy = async (
    ip: RegisteredSiteIp,
    field: "exclude_from_views" | "block_access",
    value: boolean
  ) => {
    if (selectedId === null) return;
    setUpdatingIpId(ip.id);
    setError(null);
    try {
      await updateSiteAccessIpPolicy(selectedId, ip.id, { [field]: value });
      await loadAccess(selectedId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "IP 정책 저장 실패");
    } finally {
      setUpdatingIpId(null);
    }
  };

  const handleDeleteIp = async (ip: RegisteredSiteIp) => {
    if (selectedId === null || !confirm(`"${ip.nickname}" IP를 삭제할까요?`)) return;
    setUpdatingIpId(ip.id);
    setError(null);
    try {
      await deleteSiteAccessIp(selectedId, ip.id);
      await loadAccess(selectedId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "IP 삭제 실패");
    } finally {
      setUpdatingIpId(null);
    }
  };

  const handlePurgeForeignIps = async () => {
    if (selectedId === null || !access?.analytics) return;
    const count = access.analytics.foreign_log_count ?? 0;
    if (count === 0) return;
    if (!confirm(`해외 IP 접속 기록 ${count.toLocaleString()}건을 삭제합니다. 계속할까요?`)) return;

    setPurgingForeign(true);
    setError(null);
    try {
      const res = await purgeSiteForeignIpLogs(selectedId);
      await loadAccess(selectedId);
      alert(`해외 IP 접속 기록 ${res.deleted.toLocaleString()}건을 삭제했습니다.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "해외 IP 기록 삭제 실패");
    } finally {
      setPurgingForeign(false);
    }
  };

  const selectedSite = sites.find((s) => s.id === selectedId);
  const policy = isValidAccessPolicy(access?.policy) ? access!.policy : null;
  const analytics = access?.analytics;
  const invalidPolicy = !!access && !policy && !loadingAccess;

  return (
    <PageLayout
      title="접근·IP 관리"
      description="에이전트 연결 사이트의 국가 접근, IP 조회수·차단 정책을 중앙에서 관리합니다."
    >
      <ErrorBanner error={error} />

      {loadingSites ? (
        <LoadingState />
      ) : sites.length === 0 ? (
        <EmptyState message="에이전트가 연결된 사이트가 없습니다. API·외부 연동에서 에이전트를 먼저 등록하세요." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <aside className={cardClass}>
            <h2 className="mb-3 text-sm font-semibold text-slate-500">연결된 사이트</h2>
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
                      <div className={`mt-1 text-xs ${active ? "opacity-80" : "text-slate-400"}`}>
                        {site.stack && STACK_LABELS[site.stack]}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          <div className="min-w-0 space-y-4">
            {selectedSite && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{selectedSite.name}</h2>
                  <p className="text-sm text-slate-500">{selectedSite.url}</p>
                </div>
                <button
                  type="button"
                  onClick={() => selectedId && loadAccess(selectedId)}
                  disabled={loadingAccess}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:hover:bg-slate-900"
                >
                  {loadingAccess ? "조회 중..." : "새로고침"}
                </button>
              </div>
            )}

            {loadingAccess && !access ? (
              <LoadingState />
            ) : invalidPolicy ? (
              <EmptyState message="에이전트에서 접근 정책 형식을 받지 못했습니다. 에이전트 URL과 토큰을 확인한 뒤 새로고침하세요." />
            ) : policy ? (
              <>
                {analytics && policy.capabilities?.page_view_tracking !== false && (
                  <section className={cardClass}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <h3 className="font-semibold text-slate-900 dark:text-white">조회수</h3>
                      <button
                        type="button"
                        onClick={handlePurgeForeignIps}
                        disabled={purgingForeign || (analytics.foreign_log_count ?? 0) === 0}
                        className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-red-900 dark:hover:bg-red-950/30"
                      >
                        {purgingForeign
                          ? "삭제 중..."
                          : `해외 IP 기록 삭제 (${(analytics.foreign_log_count ?? 0).toLocaleString()})`}
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      country_code가 KR이 아닌 방문 로그를 삭제합니다. 삭제 후 일별 고유 조회수가 재집계됩니다.
                    </p>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <StatCard label="오늘 고유 조회" value={analytics.today_unique_views} />
                      <StatCard label="오늘 페이지 로드" value={analytics.today_total_hits} />
                      <StatCard label="이번 달 고유 조회" value={analytics.month_unique_views} />
                      <StatCard label="이번 달 페이지 로드" value={analytics.month_total_hits} />
                    </div>
                  </section>
                )}

                <section className={cardClass}>
                  <h3 className="font-semibold text-slate-900 dark:text-white">국가 접근 정책</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    공개 페이지 접속 허용 범위입니다. 관리자 페이지는 항상 접근 가능합니다.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <PolicyButton
                      active={policy.country_mode === "all"}
                      disabled={savingPolicy}
                      onClick={() => handleCountryMode("all")}
                    >
                      전체 허용
                    </PolicyButton>
                    <PolicyButton
                      active={policy.country_mode === "kr_only"}
                      disabled={savingPolicy || policy.capabilities?.country_restriction === false}
                      onClick={() => handleCountryMode("kr_only")}
                    >
                      대한민국만 허용
                    </PolicyButton>
                  </div>
                  {policy.capabilities?.country_restriction === false && (
                    <p className="mt-2 text-xs text-amber-600">
                      이 사이트는 Laravel 연동이 필요해 국가 제한을 적용할 수 없습니다.
                    </p>
                  )}
                </section>

                <section className={cardClass}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-slate-900 dark:text-white">등록 IP</h3>
                      <p className="mt-1 text-sm text-slate-500">
                        IP별 조회수 포함/제외, 접속 허용/차단을 설정합니다.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowForm(!showForm)}
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm text-white hover:bg-slate-700 dark:bg-white dark:text-slate-900"
                    >
                      {showForm ? "닫기" : "+ IP 등록"}
                    </button>
                  </div>

                  <label className="mt-4 flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={policy.show_full_ip}
                      disabled={savingPolicy}
                      onChange={(e) => handleShowFullIp(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>관리자 화면 IP 전체 표시</span>
                  </label>

                  {showForm && (
                    <form onSubmit={handleCreateIp} className="mt-4 grid gap-3 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                      <label className="block text-sm">
                        <span className="text-slate-500">IP 주소</span>
                        <input
                          required
                          value={form.ip_address}
                          onChange={(e) => setForm({ ...form, ip_address: e.target.value })}
                          className={inputClass}
                          placeholder="203.0.113.10"
                        />
                      </label>
                      <label className="block text-sm">
                        <span className="text-slate-500">닉네임</span>
                        <input
                          required
                          value={form.nickname}
                          onChange={(e) => setForm({ ...form, nickname: e.target.value })}
                          className={inputClass}
                          placeholder="본점 PC"
                        />
                      </label>
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={form.exclude_from_views}
                          onChange={(e) => setForm({ ...form, exclude_from_views: e.target.checked })}
                        />
                        조회수·방문 로그 제외
                      </label>
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={form.block_access}
                          onChange={(e) => setForm({ ...form, block_access: e.target.checked })}
                        />
                        공개 페이지 접속 금지
                      </label>
                      <button
                        type="submit"
                        disabled={submittingIp}
                        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm text-white hover:bg-emerald-500 disabled:opacity-50"
                      >
                        {submittingIp ? "등록 중..." : "등록"}
                      </button>
                    </form>
                  )}

                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-left text-xs text-slate-500 dark:border-slate-700">
                          <th className="px-2 py-2">닉네임</th>
                          <th className="px-2 py-2">IP</th>
                          <th className="px-2 py-2 text-center">조회수 제외</th>
                          <th className="px-2 py-2 text-center">접속 금지</th>
                          <th className="px-2 py-2 text-right">관리</th>
                        </tr>
                      </thead>
                      <tbody>
                        {policy.registered_ips.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-2 py-8 text-center text-slate-400">
                              등록된 IP가 없습니다.
                            </td>
                          </tr>
                        ) : (
                          policy.registered_ips.map((ip) => (
                            <tr key={ip.id} className="border-b border-slate-100 dark:border-slate-800">
                              <td className="px-2 py-3 font-medium">{ip.nickname}</td>
                              <td className="px-2 py-3 font-mono text-xs text-slate-500">{ip.ip_address}</td>
                              <td className="px-2 py-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={ip.exclude_from_views}
                                  disabled={updatingIpId === ip.id}
                                  onChange={(e) =>
                                    handleTogglePolicy(ip, "exclude_from_views", e.target.checked)
                                  }
                                  title="ON이면 조회수·방문 로그에 포함하지 않습니다"
                                />
                              </td>
                              <td className="px-2 py-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={ip.block_access}
                                  disabled={updatingIpId === ip.id}
                                  onChange={(e) => handleTogglePolicy(ip, "block_access", e.target.checked)}
                                  title="ON이면 공개 페이지 접속을 차단합니다"
                                />
                              </td>
                              <td className="px-2 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteIp(ip)}
                                  disabled={updatingIpId === ip.id}
                                  className="text-red-600 hover:underline disabled:opacity-50"
                                >
                                  삭제
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  <p className="mt-4 text-xs text-slate-500">
                    조회수 제외 OFF = 조회수 포함 · 접속 금지 OFF = 전체 허용(해당 IP)
                  </p>
                </section>
              </>
            ) : (
              <EmptyState message="사이트를 선택하면 접근 정책이 표시됩니다." />
            )}
          </div>
        </div>
      )}
    </PageLayout>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-900">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{value.toLocaleString()}</p>
    </div>
  );
}

function PolicyButton({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-50 ${
        active
          ? "bg-emerald-600 text-white"
          : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
      }`}
    >
      {children}
    </button>
  );
}
