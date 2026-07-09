"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import PageLayout from "@/components/layouts/PageLayout";
import {
  StatusDot, ErrorBanner, LoadingState, EmptyState, cardClass, btnPrimary, btnSecondary, inputClass,
} from "@/components/ui";
import {
  fetchSites, fetchPortOneStores, testSiteAgent, fetchSiteAgentCredentials, updateSiteAgentUrl,
  type Site, type PortOneStore, type SiteAgentCredentials,
} from "@/lib/api";

export default function ApiIntegrationsPage() {
  const [sites, setSites] = useState<Site[]>([]);
  const [credentials, setCredentials] = useState<Record<number, SiteAgentCredentials>>({});
  const [portoneStores, setPortoneStores] = useState<PortOneStore[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [testingId, setTestingId] = useState<number | null>(null);
  const [revealedKeys, setRevealedKeys] = useState<Set<number>>(new Set());
  const [agentUrlDrafts, setAgentUrlDrafts] = useState<Record<number, string>>({});
  const [savingUrlId, setSavingUrlId] = useState<number | null>(null);

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    setError(null);
    try {
      const [sitesRes, portoneRes] = await Promise.all([fetchSites(), fetchPortOneStores()]);
      setSites(sitesRes.data);
      setPortoneStores(portoneRes.data);

      const creds = await Promise.all(
        sitesRes.data.map(async (site) => {
          const res = await fetchSiteAgentCredentials(site.id);
          return [site.id, res.data] as const;
        })
      );
      setCredentials(Object.fromEntries(creds));
      setAgentUrlDrafts(
        Object.fromEntries(
          creds.map(([id, data]) => [id, data.agent_url ?? data.suggested_agent_url ?? ""])
        )
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "로드 실패");
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const withAgent = sites.filter((s) => s.agent_url);
  const agentConnected = sites.filter((s) => s.latest_metric?.traffic?.data?.source === "agent");
  const defaultPortone = portoneStores.find((s) => s.is_default);

  const handleTest = async (site: Site) => {
    setTestingId(site.id);
    setError(null);
    try {
      const res = await testSiteAgent(site.id);
      setSaved(res.message);
      setTimeout(() => setSaved(null), 3000);
      await load({ silent: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "연결 테스트 실패");
    } finally {
      setTestingId(null);
    }
  };

  const handleSaveAgentUrl = async (siteId: number) => {
    const url = agentUrlDrafts[siteId]?.trim();
    if (!url) {
      setError("에이전트 URL을 입력하세요.");
      return;
    }
    setSavingUrlId(siteId);
    setError(null);
    try {
      const res = await updateSiteAgentUrl(siteId, url);
      setCredentials((prev) => ({ ...prev, [siteId]: res.data }));
      setSaved("에이전트 URL 저장됨");
      setTimeout(() => setSaved(null), 2500);
    } catch (e) {
      setError(e instanceof Error ? e.message : "URL 저장 실패");
    } finally {
      setSavingUrlId(null);
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setSaved(`${label} 복사됨`);
      setTimeout(() => setSaved(null), 2500);
    } catch {
      setError("클립보드 복사에 실패했습니다.");
    }
  };

  return (
    <PageLayout title="API·외부 연동 관리" description="에이전트 연동과 PortOne API Key를 관리합니다.">
      <ErrorBanner error={error} />

      {saved && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {saved}
        </div>
      )}

      {loading ? (
        <LoadingState />
      ) : (
        <>
          <section className={`mb-8 ${cardClass}`}>
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-white">포트원 (PortOne)</h2>
                <p className="mt-1 text-sm text-slate-500">
                  대표·하위상점 API Key · 등록 {portoneStores.length}건
                  {defaultPortone ? ` · 기본: ${defaultPortone.name}` : ""}
                </p>
              </div>
              <Link href="/api-integrations/portone" className={btnPrimary}>
                API Key 관리
              </Link>
            </div>
          </section>

          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <div className={cardClass}>
              <p className="text-xs text-slate-500">에이전트 등록</p>
              <p className="text-2xl font-bold">{withAgent.length} / {sites.length}</p>
            </div>
            <div className={cardClass}>
              <p className="text-xs text-slate-500">에이전트 연결됨</p>
              <p className="text-2xl font-bold text-emerald-600">{agentConnected.length}</p>
            </div>
            <div className={cardClass}>
              <p className="text-xs text-slate-500">미연결</p>
              <p className="text-2xl font-bold">{sites.length - agentConnected.length}</p>
            </div>
          </div>

          <section className="mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">모니터링 에이전트</h2>
            <p className="mt-1 text-sm text-slate-500">
              프로젝트 등록 시 <strong>모니터링 전용 API KEY</strong>가 자동 생성됩니다.
              외부 WordPress/Laravel 에이전트 플러그인에 붙여넣으세요. PortOne 결제 Key와는 별개입니다.
            </p>
          </section>

          {sites.length === 0 ? (
            <EmptyState message="등록된 사이트가 없습니다. 프로젝트 관리에서 사이트를 먼저 추가하세요." />
          ) : (
            <div className="space-y-4">
              {sites.map((site) => {
                const traffic = site.latest_metric?.traffic;
                const cred = credentials[site.id];
                const agentConnected = cred?.agent_connected ?? false;

                return (
                  <article key={site.id} className={cardClass}>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-slate-900 dark:text-white">{site.name}</h3>
                          <StatusDot status={agentConnected ? "online" : "degraded"} />
                          {!agentConnected && (
                            <span className="rounded bg-amber-50 px-2 py-0.5 text-xs text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                              미연결
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-slate-500">{site.url}</p>
                      </div>
                      {cred && (
                        <button
                          onClick={() => handleTest(site)}
                          disabled={testingId === site.id}
                          className={btnPrimary}
                        >
                          {testingId === site.id ? "테스트 중..." : "연결 테스트"}
                        </button>
                      )}
                    </div>

                    {cred ? (
                      <div className="mt-4 space-y-4 border-t border-slate-100 pt-4 dark:border-slate-700">
                        {cred.plugin_hint && (
                          <p className="text-sm text-slate-600 dark:text-slate-400">{cred.plugin_hint}</p>
                        )}

                        <div>
                          <p className="text-xs font-medium text-slate-500">
                            에이전트 URL
                            {!agentConnected && (
                              <span className="ml-2 font-normal text-amber-600">· 플러그인에 표시된 URL을 입력하세요</span>
                            )}
                          </p>
                          {!agentConnected ? (
                            <div className="mt-1 flex flex-wrap gap-2">
                              <input
                                type="url"
                                value={agentUrlDrafts[site.id] ?? cred.agent_url ?? ""}
                                onChange={(e) =>
                                  setAgentUrlDrafts((prev) => ({ ...prev, [site.id]: e.target.value }))
                                }
                                placeholder={cred.suggested_agent_url ?? "https://example.com/wormsbro-agent.php"}
                                className={`min-w-0 flex-1 font-mono text-sm ${inputClass}`}
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveAgentUrl(site.id)}
                                disabled={savingUrlId === site.id}
                                className={btnSecondary}
                              >
                                {savingUrlId === site.id ? "저장 중..." : "URL 저장"}
                              </button>
                            </div>
                          ) : cred.agent_url ? (
                            <div className="mt-1 flex flex-wrap gap-2">
                              <input
                                readOnly
                                value={cred.agent_url}
                                className={`min-w-0 flex-1 font-mono text-sm ${inputClass}`}
                              />
                              <button
                                type="button"
                                onClick={() => copyText(cred.agent_url!, "에이전트 URL")}
                                className={btnSecondary}
                              >
                                URL 복사
                              </button>
                            </div>
                          ) : null}
                        </div>

                        <div>
                          <p className="text-xs font-medium text-slate-500">
                            에이전트 API KEY <span className="font-normal text-slate-400">(모니터링 전용)</span>
                            {!agentConnected && (
                              <span className="ml-2 font-normal text-amber-600">· WordPress/Laravel에 등록하세요</span>
                            )}
                          </p>
                          <div className="mt-1 flex flex-wrap gap-2">
                            <input
                              readOnly
                              type={!agentConnected || revealedKeys.has(site.id) ? "text" : "password"}
                              value={cred.api_token}
                              className={`min-w-0 flex-1 font-mono text-sm ${inputClass}`}
                            />
                            {agentConnected && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRevealedKeys((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(site.id)) next.delete(site.id);
                                    else next.add(site.id);
                                    return next;
                                  });
                                }}
                                className={btnSecondary}
                              >
                                {revealedKeys.has(site.id) ? "숨기기" : "보기"}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => copyText(cred.api_token, "API KEY")}
                              className={btnSecondary}
                            >
                              KEY 복사
                            </button>
                          </div>
                        </div>

                        {site.stack === "wordpress" && (
                          <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-400">
                            <li>WordPress 플러그인에 표시된 <strong>에이전트 URL</strong> 확인 후 위에 저장</li>
                            <li>WordPress 관리자 → <strong>설정 → WormsBro Agent</strong> → API KEY 붙여넣기</li>
                            <li>위 <strong>연결 테스트</strong> 실행</li>
                          </ol>
                        )}

                        <dl className="grid gap-2 text-sm sm:grid-cols-2">
                          <div>
                            <dt className="text-slate-400">트래픽 소스</dt>
                            <dd className="font-medium">{agentConnected ? "에이전트" : traffic ? "추정치" : "—"}</dd>
                          </div>
                          <div>
                            <dt className="text-slate-400">로그 수집</dt>
                            <dd className="font-medium">
                              {site.latest_metric?.errors?.data?.agent_logs ? "가능" : site.agent_url ? "대기" : "—"}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    ) : (
                      <p className="mt-4 text-sm text-slate-400">API KEY 불러오는 중...</p>
                    )}

                    {traffic?.issues && traffic.issues.length > 0 && (
                      <ul className="mt-3 space-y-1">
                        {traffic.issues.map((issue, i) => (
                          <li key={i} className="text-xs text-amber-600">· {issue}</li>
                        ))}
                      </ul>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </PageLayout>
  );
}
