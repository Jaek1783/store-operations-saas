"use client";

import { useCallback, useEffect, useState } from "react";
import PageLayout from "@/components/layouts/PageLayout";
import {
  ErrorBanner, LoadingState, EmptyState, cardClass,
  inputClass, btnPrimary, btnDanger, StatusDot,
} from "@/components/ui";
import {
  fetchIncidents, createIncident, updateIncident, deleteIncident,
  fetchSites, type Incident, type Site,
} from "@/lib/api";
import { SEVERITY_LABELS, formatDate } from "@/lib/constants";

function occurrenceLabels(inc: Incident): { occurred: string; resolved: string } {
  const n = inc.occurrence_number ?? 1;
  if (n > 1) {
    return {
      occurred: `${n}차 에러 발생일`,
      resolved: `${n}차 에러 해결일`,
    };
  }

  return {
    occurred: "발생일",
    resolved: "해결일",
  };
}

export default function IncidentsPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", severity: "medium", site_id: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [inc, s] = await Promise.all([fetchIncidents(), fetchSites()]);
      setIncidents(inc.data);
      setSites(s.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "로드 실패");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createIncident({
        title: form.title,
        description: form.description || null,
        severity: form.severity,
        site_id: form.site_id ? Number(form.site_id) : null,
      });
      setForm({ title: "", description: "", severity: "medium", site_id: "" });
      setShowForm(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "등록 실패");
    }
  };

  const handleResolve = async (id: number) => {
    try {
      await updateIncident(id, { status: "resolved" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "상태 변경 실패");
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("삭제할까요?")) return;
    try {
      await deleteIncident(id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "삭제 실패");
    }
  };

  const openCount = incidents.filter((i) => i.status !== "resolved").length;

  return (
    <PageLayout title="장애, 점검 이력" description="장애·점검 발생 및 해결 이력을 조회합니다.">
      <div className="mb-6 flex items-center justify-between">
        <p className="text-sm text-slate-500">미해결 {openCount}건</p>
        <button onClick={() => setShowForm(!showForm)} className={btnPrimary}>
          {showForm ? "닫기" : "+ 장애 등록"}
        </button>
      </div>

      <ErrorBanner error={error} />

      {showForm && (
        <form onSubmit={handleCreate} className={`mb-6 ${cardClass}`}>
          <h2 className="mb-4 font-semibold">새 장애 등록</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm sm:col-span-2">
              <span className="text-slate-600">제목</span>
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} />
            </label>
            <label className="block text-sm">
              <span className="text-slate-600">심각도</span>
              <select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })} className={inputClass}>
                {Object.entries(SEVERITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-slate-600">관련 사이트</span>
              <select value={form.site_id} onChange={(e) => setForm({ ...form, site_id: e.target.value })} className={inputClass}>
                <option value="">없음</option>
                {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="text-slate-600">설명</span>
              <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputClass} rows={3} />
            </label>
          </div>
          <button type="submit" className={`mt-4 ${btnPrimary}`}>등록</button>
        </form>
      )}

      {loading ? <LoadingState /> : incidents.length === 0 ? (
        <EmptyState message="등록된 이력이 없습니다." />
      ) : (
        <div className="space-y-4">
          {incidents.map((inc) => {
            const labels = occurrenceLabels(inc);
            const occurredAt = inc.occurred_at ?? inc.created_at;

            return (
              <article key={inc.id} className={cardClass}>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusDot status={inc.status} />
                      <h2 className="font-semibold text-slate-900 dark:text-white">{inc.title}</h2>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-700">
                        {SEVERITY_LABELS[inc.severity] ?? inc.severity}
                      </span>
                      {(inc.occurrence_number ?? 1) > 1 && (
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                          {inc.occurrence_number}차 반복
                        </span>
                      )}
                    </div>
                    {inc.description && (
                      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-500">{inc.description}</p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                      {inc.site?.name && <span>{inc.site.name}</span>}
                      <span>{labels.occurred}: {formatDate(occurredAt)}</span>
                      {inc.resolved_at && (
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {labels.resolved}: {formatDate(inc.resolved_at)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {inc.status !== "resolved" && (
                      <button onClick={() => handleResolve(inc.id)} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm text-white hover:bg-emerald-500">
                        해결
                      </button>
                    )}
                    <button onClick={() => handleDelete(inc.id)} className={btnDanger}>삭제</button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </PageLayout>
  );
}
