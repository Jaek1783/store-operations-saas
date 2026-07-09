"use client";

import { useCallback, useEffect, useState } from "react";
import {
  checkSite,
  createSite,
  deleteSite,
  fetchSites,
  type Site,
  type SiteStack,
} from "@/lib/api";

const STACK_LABELS: Record<SiteStack, string> = {
  laravel: "Laravel",
  wordpress: "WordPress",
  nextjs: "Next.js",
  other: "기타",
};

const STATUS_COLOR: Record<string, string> = {
  online: "bg-emerald-500",
  offline: "bg-red-500",
  degraded: "bg-amber-500",
  unknown: "bg-slate-400",
};

function ScoreBadge({ score, label }: { score?: number; label: string }) {
  const color =
    score === undefined
      ? "text-slate-400"
      : score >= 80
        ? "text-emerald-600"
        : score >= 50
          ? "text-amber-600"
          : "text-red-600";

  return (
    <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`text-xl font-bold ${color}`}>
        {score !== undefined ? score : "—"}
      </p>
    </div>
  );
}

export default function ProjectsPage() {
  const [sites, setSites] = useState<Site[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkingId, setCheckingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    url: "",
    stack: "other" as SiteStack,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchSites();
      setSites(res.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "목록 로드 실패");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createSite({
        name: form.name,
        url: form.url,
        stack: form.stack,
      });
      setForm({ name: "", url: "", stack: "other" });
      setShowForm(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "등록 실패");
    }
  };

  const handleCheck = async (id: number) => {
    setCheckingId(id);
    try {
      await checkSite(id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "점검 실패");
    } finally {
      setCheckingId(null);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("이 사이트를 삭제할까요?")) return;
    try {
      await deleteSite(id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "삭제 실패");
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-200 p-8 dark:from-slate-950 dark:to-slate-900">

      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              프로젝트 관리
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              원격 사이트 트래픽 · 오류 · SEO 통합 모니터링
            </p>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 dark:bg-white dark:text-slate-900"
          >
            {showForm ? "닫기" : "+ 사이트 등록"}
          </button>
        </div>

        {error && (
          <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            {error}
          </p>
        )}

        {showForm && (
          <form
            onSubmit={handleCreate}
            className="mb-8 rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-800"
          >
            <h2 className="mb-4 font-semibold text-slate-900 dark:text-white">
              새 사이트 등록
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="text-slate-600 dark:text-slate-400">이름</span>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-600 dark:bg-slate-900"
                  placeholder="A사이트"
                />
              </label>
              <label className="block text-sm">
                <span className="text-slate-600 dark:text-slate-400">URL</span>
                <input
                  required
                  type="url"
                  value={form.url}
                  onChange={(e) => setForm({ ...form, url: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-600 dark:bg-slate-900"
                  placeholder="https://example.com"
                />
              </label>
              <label className="block text-sm">
                <span className="text-slate-600 dark:text-slate-400">스택</span>
                <select
                  value={form.stack}
                  onChange={(e) =>
                    setForm({ ...form, stack: e.target.value as SiteStack })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-600 dark:bg-slate-900"
                >
                  {Object.entries(STACK_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              등록 시 에이전트 API KEY와 URL이 자동 생성됩니다.{" "}
              <strong>API·외부 연동 관리</strong>에서 KEY를 확인하고 WordPress 플러그인 등에 등록하세요.
            </p>
            <button
              type="submit"
              className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500"
            >
              등록
            </button>
          </form>
        )}

        {loading ? (
          <p className="text-slate-500">불러오는 중...</p>
        ) : sites.length === 0 ? (
          <div className="rounded-2xl bg-white p-12 text-center shadow-xl dark:bg-slate-800">
            <p className="text-slate-500">등록된 사이트가 없습니다.</p>
            <p className="mt-2 text-sm text-slate-400">
              URL만 입력해도 SEO·오류 점검이 가능합니다. 트래픽은 에이전트 설치 시
              정확한 수치를 확인할 수 있습니다.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {sites.map((site) => {
              const m = site.latest_metric;
              return (
                <article
                  key={site.id}
                  className="rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-800"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-block h-2.5 w-2.5 rounded-full ${STATUS_COLOR[site.status] ?? STATUS_COLOR.unknown}`}
                        />
                        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                          {site.name}
                        </h2>
                        {site.stack && (
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                            {STACK_LABELS[site.stack] ?? site.stack}
                          </span>
                        )}
                        <SearchConsoleBadge gsc={getSearchConsoleData(m?.seo?.data)} />
                      </div>
                      <a
                        href={site.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-blue-600 hover:underline"
                      >
                        {site.url}
                      </a>
                      {site.last_checked_at && (
                        <p className="mt-1 text-xs text-slate-400">
                          마지막 점검:{" "}
                          {new Date(site.last_checked_at).toLocaleString("ko-KR")}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleCheck(site.id)}
                        disabled={checkingId === site.id}
                        className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm text-white hover:bg-slate-700 disabled:opacity-50 dark:bg-white dark:text-slate-900"
                      >
                        {checkingId === site.id ? "점검 중..." : "점검 실행"}
                      </button>
                      <button
                        onClick={() => handleDelete(site.id)}
                        className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
                      >
                        삭제
                      </button>
                    </div>
                  </div>

                  {m ? (
                    <>
                      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <ScoreBadge score={m.overall_score} label="종합" />
                        <ScoreBadge score={m.seo?.score} label="SEO" />
                        <ScoreBadge score={m.errors?.score} label="오류" />
                        <ScoreBadge score={m.traffic?.score} label="트래픽" />
                      </div>

                      <div className="mt-4 grid gap-4 sm:grid-cols-3">
                        <IssueList title="SEO" items={m.seo?.issues ?? []} data={m.seo?.data} />
                        <IssueList title="오류" items={m.errors?.issues ?? []} data={m.errors?.data} />
                        <IssueList title="트래픽" items={m.traffic?.issues ?? []} data={m.traffic?.data} />
                      </div>

                      <SslPanel ssl={getSslData(m.errors?.data)} />
                      <SearchConsolePanel gsc={getSearchConsoleData(m.seo?.data)} />
                    </>
                  ) : (
                    <p className="mt-4 text-sm text-slate-400">
                      아직 점검 기록이 없습니다. 「점검 실행」을 눌러주세요.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

function getSslData(data?: Record<string, unknown>): Record<string, unknown> | null {
  if (!data || typeof data.ssl !== "object" || data.ssl === null) return null;
  return data.ssl as Record<string, unknown>;
}

function getSearchConsoleData(
  data?: Record<string, unknown>
): Record<string, unknown> | null {
  if (!data || typeof data.search_console !== "object" || data.search_console === null) {
    return null;
  }
  return data.search_console as Record<string, unknown>;
}

const GSC_METHOD_LABELS: Record<string, string> = {
  meta: "HTML 메타 태그",
  html_file: "HTML 파일",
  dns: "DNS TXT",
};

function SearchConsoleBadge({ gsc }: { gsc: Record<string, unknown> | null }) {
  if (!gsc) return null;

  const connected = gsc.connected === true;
  const label = connected ? "GSC 연결됨" : "GSC 미연결";

  return (
    <span
      className={`rounded px-2 py-0.5 text-xs font-medium ${
        connected
          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
          : "bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400"
      }`}
    >
      {label}
    </span>
  );
}

function SearchConsolePanel({ gsc }: { gsc: Record<string, unknown> | null }) {
  if (!gsc) return null;

  const connected = gsc.connected === true;
  const method = typeof gsc.method === "string" ? gsc.method : null;
  const tokenHint = typeof gsc.token_hint === "string" ? gsc.token_hint : null;
  const detail = typeof gsc.detail === "string" ? gsc.detail : null;

  const statusLabel = connected ? "연결됨" : "미연결";
  const statusColor = connected
    ? "text-emerald-600 bg-emerald-50 dark:bg-emerald-950"
    : "text-slate-500 bg-slate-100 dark:bg-slate-700";

  return (
    <div className="mt-4 rounded-lg border border-slate-200 p-4 dark:border-slate-600">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Google Search Console
        </h3>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColor}`}>
          {statusLabel}
        </span>
      </div>

      <dl className="grid gap-2 text-xs sm:grid-cols-2">
        <div>
          <dt className="text-slate-400">연결 여부</dt>
          <dd className="font-medium text-slate-700 dark:text-slate-200">
            {connected
              ? "사이트 소유권 확인(verification) 감지됨"
              : "verification 태그·파일·DNS 미감지"}
          </dd>
        </div>
        <div>
          <dt className="text-slate-400">확인 방식</dt>
          <dd className="font-medium text-slate-700 dark:text-slate-200">
            {method ? (GSC_METHOD_LABELS[method] ?? method) : "—"}
          </dd>
        </div>
        {(tokenHint || detail) && (
          <div className="sm:col-span-2">
            <dt className="text-slate-400">확인 정보</dt>
            <dd className="font-medium text-slate-700 dark:text-slate-200">
              {detail ?? tokenHint}
            </dd>
          </div>
        )}
      </dl>

      {!connected && (
        <p className="mt-3 text-xs text-slate-500">
          Search Console에 사이트를 등록하고 HTML 메타 태그, HTML 파일, DNS TXT 중
          하나로 소유권을 확인하면 「연결됨」으로 표시됩니다.
        </p>
      )}
    </div>
  );
}

function SslPanel({ ssl }: { ssl: Record<string, unknown> | null }) {
  if (!ssl) return null;

  const enabled = ssl.enabled === true;
  const valid = ssl.valid === true;
  const daysLeft = typeof ssl.days_left === "number" ? ssl.days_left : null;
  const monthsLeft = typeof ssl.months_left === "number" ? ssl.months_left : null;

  const statusLabel = !enabled
    ? "미적용"
    : !valid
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
    <div className="mt-4 rounded-lg border border-slate-200 p-4 dark:border-slate-600">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300">
          SSL 인증서
        </h3>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColor}`}>
          {statusLabel}
        </span>
      </div>

      <dl className="grid gap-2 text-xs sm:grid-cols-2">
        <div>
          <dt className="text-slate-400">HTTPS 적용</dt>
          <dd className="font-medium text-slate-700 dark:text-slate-200">
            {enabled ? "적용됨" : "미적용"}
          </dd>
        </div>
        <div>
          <dt className="text-slate-400">연결 도메인</dt>
          <dd className="font-medium text-slate-700 dark:text-slate-200">
            {String(ssl.host ?? ssl.subject ?? "—")}
          </dd>
        </div>
        <div>
          <dt className="text-slate-400">발급 기관</dt>
          <dd className="font-medium text-slate-700 dark:text-slate-200">
            {String(ssl.issuer ?? "—")}
            {ssl.issuer_org ? ` (${String(ssl.issuer_org)})` : ""}
          </dd>
        </div>
        <div>
          <dt className="text-slate-400">TLS 프로토콜</dt>
          <dd className="font-medium text-slate-700 dark:text-slate-200">
            {String(ssl.protocol ?? "—")}
          </dd>
        </div>
        <div>
          <dt className="text-slate-400">발급일</dt>
          <dd className="font-medium text-slate-700 dark:text-slate-200">
            {String(ssl.issued_at ?? "—")}
          </dd>
        </div>
        <div>
          <dt className="text-slate-400">만료일</dt>
          <dd className="font-medium text-slate-700 dark:text-slate-200">
            {String(ssl.expires_at ?? "—")}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-slate-400">남은 기간</dt>
          <dd className="font-medium text-slate-700 dark:text-slate-200">
            {daysLeft !== null
              ? `${daysLeft}일 (약 ${monthsLeft}개월)`
              : String(ssl.reason ?? "—")}
          </dd>
        </div>
        {Array.isArray(ssl.san_domains) && ssl.san_domains.length > 0 && (
          <div className="sm:col-span-2">
            <dt className="text-slate-400">적용 도메인 (SAN)</dt>
            <dd className="mt-1 font-medium text-slate-700 dark:text-slate-200">
              {(ssl.san_domains as string[]).join(", ")}
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}

function IssueList({
  title,
  items,
  data,
}: {
  title: string;
  items: string[];
  data?: Record<string, unknown>;
}) {
  return (
    <div className="rounded-lg border border-slate-100 p-3 dark:border-slate-700">
      <h3 className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">
        {title}
      </h3>
      {items.length === 0 ? (
        <p className="text-xs text-emerald-600">이상 없음</p>
      ) : (
        <ul className="space-y-1">
          {items.map((item, i) => (
            <li key={i} className="text-xs text-amber-700 dark:text-amber-400">
              · {item}
            </li>
          ))}
        </ul>
      )}
      {data && title === "트래픽" && data.requests_today !== undefined && (
        <p className="mt-2 text-xs text-slate-500">
          오늘 요청: {String(data.requests_today)} / 방문자:{" "}
          {String(data.unique_visitors_today ?? "—")}
        </p>
      )}
      {data && title === "SEO" && data.title !== undefined && (
        <p className="mt-2 truncate text-xs text-slate-500">
          title: {String(data.title || "(없음)")}
        </p>
      )}
      {data && title === "SEO" && typeof data.search_console === "object" && data.search_console !== null && (
        <p className="mt-2 text-xs text-slate-500">
          GSC: {(data.search_console as Record<string, unknown>).connected === true ? "연결됨" : "미연결"}
        </p>
      )}
    </div>
  );
}
