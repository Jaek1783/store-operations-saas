"use client";

import { useCallback, useEffect, useState } from "react";
import PageLayout from "@/components/layouts/PageLayout";
import { ErrorBanner, LoadingState, EmptyState, cardClass, inputClass, btnPrimary, btnDanger, StatusDot } from "@/components/ui";
import { fetchDeployments, createDeployment, deleteDeployment, fetchSites, type Deployment, type Site } from "@/lib/api";
import { formatDate } from "@/lib/constants";

export default function DeploymentsPage() {
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ version: "", environment: "production", site_id: "", notes: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [d, s] = await Promise.all([fetchDeployments(), fetchSites()]);
      setDeployments(d.data);
      setSites(s.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "로드 실패");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <PageLayout title="개발·배포 관리" description="배포 이력과 환경을 관리합니다.">
      <div className="mb-6 flex justify-end">
        <button onClick={() => setShowForm(!showForm)} className={btnPrimary}>
          {showForm ? "닫기" : "+ 배포 기록"}
        </button>
      </div>
      <ErrorBanner error={error} />

      {showForm && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createDeployment({
              version: form.version,
              environment: form.environment,
              site_id: form.site_id ? Number(form.site_id) : null,
              notes: form.notes || null,
            });
            setForm({ version: "", environment: "production", site_id: "", notes: "" });
            setShowForm(false);
            load();
          }}
          className={`mb-6 ${cardClass}`}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm"><span className="text-slate-600">버전</span>
              <input required value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} className={inputClass} placeholder="1.2.0" />
            </label>
            <label className="block text-sm"><span className="text-slate-600">환경</span>
              <select value={form.environment} onChange={(e) => setForm({ ...form, environment: e.target.value })} className={inputClass}>
                <option value="development">개발</option>
                <option value="staging">스테이징</option>
                <option value="production">운영</option>
              </select>
            </label>
            <label className="block text-sm"><span className="text-slate-600">사이트</span>
              <select value={form.site_id} onChange={(e) => setForm({ ...form, site_id: e.target.value })} className={inputClass}>
                <option value="">없음</option>
                {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <label className="block text-sm sm:col-span-2"><span className="text-slate-600">메모</span>
              <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={inputClass} />
            </label>
          </div>
          <button type="submit" className={`mt-4 ${btnPrimary}`}>등록</button>
        </form>
      )}

      {loading ? <LoadingState /> : deployments.length === 0 ? (
        <EmptyState message="배포 기록이 없습니다." />
      ) : (
        <div className="space-y-4">
          {deployments.map((d) => (
            <article key={d.id} className={cardClass}>
              <div className="flex justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <StatusDot status={d.status} />
                    <h2 className="font-semibold">v{d.version}</h2>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-700">{d.environment}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-500">
                    {d.site?.name && `${d.site.name} · `}{formatDate(d.deployed_at)}
                  </p>
                  {d.notes && <p className="mt-1 text-xs text-slate-400">{d.notes}</p>}
                </div>
                <button onClick={async () => { if (confirm("삭제?")) { await deleteDeployment(d.id); load(); } }} className={btnDanger}>삭제</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </PageLayout>
  );
}
