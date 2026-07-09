"use client";

import { useCallback, useEffect, useState } from "react";
import PageLayout from "@/components/layouts/PageLayout";
import {
  ErrorBanner, LoadingState, EmptyState, cardClass, inputClass, btnPrimary, btnDanger, StatusDot, StatCard,
} from "@/components/ui";
import {
  fetchServers, createServer, deleteServer,
  fetchStorageBuckets, fetchStorageUsageSummary, createStorageBucket, deleteStorageBucket,
  fetchSites, type Server, type StorageUsageSummary, type Site,
} from "@/lib/api";

const TYPE_LABELS: Record<string, string> = { physical: "물리", virtual: "가상", cloud: "클라우드" };

export default function InfrastructurePage() {
  const [tab, setTab] = useState<"servers" | "storage">("storage");
  const [servers, setServers] = useState<Server[]>([]);
  const [storage, setStorage] = useState<StorageUsageSummary | null>(null);
  const [sites, setSites] = useState<Site[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showServerForm, setShowServerForm] = useState(false);
  const [showBucketForm, setShowBucketForm] = useState(false);
  const [serverForm, setServerForm] = useState({ name: "", host: "", type: "virtual", region: "", notes: "" });
  const [bucketForm, setBucketForm] = useState({
    name: "", bucket_name: "", endpoint: "", public_url: "", account_id: "",
    access_key_id: "", secret_access_key: "", site_id: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [srv, stg, s] = await Promise.all([
        fetchServers(),
        fetchStorageUsageSummary(),
        fetchSites(),
      ]);
      setServers(srv.data);
      setStorage(stg.data);
      setSites(s.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "로드 실패");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const online = servers.filter((s) => s.status === "online").length;

  return (
    <PageLayout title="인프라 관리" description="서버, 스토리지(R2) 등 인프라 자원을 관리합니다.">
      <div className="mb-6 flex gap-2">
        {([
          ["storage", "R2 스토리지"],
          ["servers", "서버"],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${tab === key ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900" : "bg-white text-slate-600 dark:bg-slate-800"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <ErrorBanner error={error} />

      {loading ? <LoadingState /> : tab === "storage" ? (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <StatCard label="등록 버킷" value={storage?.buckets.length ?? 0} />
            <StatCard label="총 용량" value={storage?.total_size_human ?? "—"} />
            <StatCard label="총 객체 수" value={storage?.total_objects ?? "—"} />
          </div>

          <div className="mb-4 flex items-center justify-between">
            <p className="text-xs text-slate-500">
              용량 조회: 시스템 설정 → Cloudflare API 토큰 등록 후 사용 (또는 버킷별 S3 키)
            </p>
            <button onClick={() => setShowBucketForm(!showBucketForm)} className={btnPrimary}>
              {showBucketForm ? "닫기" : "+ R2 버킷 등록"}
            </button>
          </div>

          {showBucketForm && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await createStorageBucket({
                  ...bucketForm,
                  site_id: bucketForm.site_id ? Number(bucketForm.site_id) : undefined,
                });
                setBucketForm({ name: "", bucket_name: "", endpoint: "", public_url: "", account_id: "", access_key_id: "", secret_access_key: "", site_id: "" });
                setShowBucketForm(false);
                load();
              }}
              className={`mb-6 ${cardClass}`}
            >
              <h2 className="mb-4 font-semibold">R2 버킷 등록</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm"><span className="text-slate-600">표시 이름</span>
                  <input required value={bucketForm.name} onChange={(e) => setBucketForm({ ...bucketForm, name: e.target.value })} className={inputClass} placeholder="Brush Blending 이미지" />
                </label>
                <label className="block text-sm"><span className="text-slate-600">버킷 이름</span>
                  <input required value={bucketForm.bucket_name} onChange={(e) => setBucketForm({ ...bucketForm, bucket_name: e.target.value })} className={inputClass} placeholder="bsbl-images" />
                </label>
                <label className="block text-sm"><span className="text-slate-600">R2 Endpoint</span>
                  <input value={bucketForm.endpoint} onChange={(e) => setBucketForm({ ...bucketForm, endpoint: e.target.value })} className={inputClass} placeholder="https://{account_id}.r2.cloudflarestorage.com" />
                </label>
                <label className="block text-sm"><span className="text-slate-600">공개 URL</span>
                  <input value={bucketForm.public_url} onChange={(e) => setBucketForm({ ...bucketForm, public_url: e.target.value })} className={inputClass} placeholder="https://pub-xxx.r2.dev" />
                </label>
                <label className="block text-sm"><span className="text-slate-600">Account ID (선택)</span>
                  <input value={bucketForm.account_id} onChange={(e) => setBucketForm({ ...bucketForm, account_id: e.target.value })} className={inputClass} />
                </label>
                <label className="block text-sm"><span className="text-slate-600">연결 사이트</span>
                  <select value={bucketForm.site_id} onChange={(e) => setBucketForm({ ...bucketForm, site_id: e.target.value })} className={inputClass}>
                    <option value="">없음</option>
                    {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </label>
                <label className="block text-sm"><span className="text-slate-600">Access Key (선택, S3 방식 조회)</span>
                  <input value={bucketForm.access_key_id} onChange={(e) => setBucketForm({ ...bucketForm, access_key_id: e.target.value })} className={inputClass} />
                </label>
                <label className="block text-sm"><span className="text-slate-600">Secret Key (선택)</span>
                  <input type="password" value={bucketForm.secret_access_key} onChange={(e) => setBucketForm({ ...bucketForm, secret_access_key: e.target.value })} className={inputClass} />
                </label>
              </div>
              <button type="submit" className={`mt-4 ${btnPrimary}`}>등록</button>
            </form>
          )}

          {!storage || storage.buckets.length === 0 ? (
            <EmptyState message="등록된 R2 버킷이 없습니다." />
          ) : (
            <div className="space-y-4">
              {storage.buckets.map(({ bucket, usage }) => (
                <article key={bucket.id} className={cardClass}>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="font-semibold text-slate-900 dark:text-white">{bucket.name}</h2>
                        <span className="rounded bg-orange-100 px-2 py-0.5 text-xs text-orange-700 dark:bg-orange-950 dark:text-orange-300">R2</span>
                      </div>
                      <p className="mt-1 text-sm text-slate-500">{bucket.bucket_name}</p>
                      {bucket.public_url && (
                        <a href={bucket.public_url} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline">{bucket.public_url}</a>
                      )}
                      {bucket.site && <p className="mt-1 text-xs text-slate-400">사이트: {bucket.site.name}</p>}
                    </div>
                    <button onClick={async () => { if (confirm("삭제?")) { await deleteStorageBucket(bucket.id); load(); } }} className={btnDanger}>삭제</button>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
                      <p className="text-xs text-slate-500">총 용량</p>
                      <p className="text-lg font-bold text-slate-900 dark:text-white">{usage.total_size_human ?? "—"}</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
                      <p className="text-xs text-slate-500">데이터</p>
                      <p className="text-lg font-bold">{usage.payload_size_human ?? "—"}</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
                      <p className="text-xs text-slate-500">메타데이터</p>
                      <p className="text-lg font-bold">{usage.metadata_size_human ?? "—"}</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
                      <p className="text-xs text-slate-500">객체 수</p>
                      <p className="text-lg font-bold">{usage.object_count ?? "—"}</p>
                    </div>
                  </div>
                  {usage.error && <p className="mt-2 text-xs text-amber-600">{usage.error}</p>}
                  <p className="mt-2 text-xs text-slate-400">조회 방식: {usage.source}</p>
                </article>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <StatCard label="총 서버" value={servers.length} />
            <StatCard label="온라인" value={online} color="text-emerald-600" />
            <StatCard label="오프라인" value={servers.length - online} color="text-red-600" />
          </div>
          <div className="mb-6 flex justify-end">
            <button onClick={() => setShowServerForm(!showServerForm)} className={btnPrimary}>
              {showServerForm ? "닫기" : "+ 서버 등록"}
            </button>
          </div>
          {showServerForm && (
            <form onSubmit={async (e) => { e.preventDefault(); await createServer(serverForm); setServerForm({ name: "", host: "", type: "virtual", region: "", notes: "" }); setShowServerForm(false); load(); }} className={`mb-6 ${cardClass}`}>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm"><span className="text-slate-600">이름</span><input required value={serverForm.name} onChange={(e) => setServerForm({ ...serverForm, name: e.target.value })} className={inputClass} /></label>
                <label className="block text-sm"><span className="text-slate-600">호스트</span><input required value={serverForm.host} onChange={(e) => setServerForm({ ...serverForm, host: e.target.value })} className={inputClass} /></label>
                <label className="block text-sm"><span className="text-slate-600">유형</span><select value={serverForm.type} onChange={(e) => setServerForm({ ...serverForm, type: e.target.value })} className={inputClass}>{Object.entries(TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                <label className="block text-sm"><span className="text-slate-600">리전</span><input value={serverForm.region} onChange={(e) => setServerForm({ ...serverForm, region: e.target.value })} className={inputClass} /></label>
              </div>
              <button type="submit" className={`mt-4 ${btnPrimary}`}>등록</button>
            </form>
          )}
          {servers.length === 0 ? <EmptyState message="등록된 서버가 없습니다." /> : (
            <div className="overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-slate-800">
              <table className="w-full text-sm">
                <thead className="border-b border-slate-100 bg-slate-50 dark:border-slate-700 dark:bg-slate-900">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium text-slate-500">이름</th>
                    <th className="px-4 py-3 text-left font-medium text-slate-500">호스트</th>
                    <th className="px-4 py-3 text-left font-medium text-slate-500">유형</th>
                    <th className="px-4 py-3 text-left font-medium text-slate-500">상태</th>
                    <th className="px-4 py-3 text-left font-medium text-slate-500">리전</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {servers.map((s) => (
                    <tr key={s.id} className="border-b border-slate-50 dark:border-slate-700">
                      <td className="px-4 py-3 font-medium">{s.name}</td>
                      <td className="px-4 py-3 text-slate-600">{s.host}</td>
                      <td className="px-4 py-3">{TYPE_LABELS[s.type] ?? s.type}</td>
                      <td className="px-4 py-3"><span className="flex items-center gap-2"><StatusDot status={s.status} />{s.status}</span></td>
                      <td className="px-4 py-3 text-slate-500">{s.region ?? "—"}</td>
                      <td className="px-4 py-3"><button onClick={async () => { if (confirm("삭제?")) { await deleteServer(s.id); load(); } }} className={btnDanger}>삭제</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </PageLayout>
  );
}
