"use client";

import { useCallback, useEffect, useState } from "react";
import PageLayout from "@/components/layouts/PageLayout";
import { ErrorBanner, LoadingState, EmptyState, cardClass, inputClass, btnPrimary, btnDanger, StatusDot } from "@/components/ui";
import {
  fetchMaintenanceWindows, createMaintenanceWindow, deleteMaintenanceWindow,
  fetchRunbooks, createRunbook, deleteRunbook,
  type MaintenanceWindow, type Runbook,
} from "@/lib/api";
import { formatDate } from "@/lib/constants";

export default function OperationsPage() {
  const [windows, setWindows] = useState<MaintenanceWindow[]>([]);
  const [runbooks, setRunbooks] = useState<Runbook[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"maintenance" | "runbooks">("maintenance");
  const [mwForm, setMwForm] = useState({ title: "", description: "", starts_at: "", ends_at: "" });
  const [rbForm, setRbForm] = useState({ title: "", category: "operations", content: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [mw, rb] = await Promise.all([fetchMaintenanceWindows(), fetchRunbooks()]);
      setWindows(mw.data);
      setRunbooks(rb.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "로드 실패");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <PageLayout title="운영·유지보수 관리" description="유지보수 일정과 운영 런북을 관리합니다.">
      <div className="mb-6 flex gap-2">
        {(["maintenance", "runbooks"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${tab === t ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900" : "bg-white text-slate-600 dark:bg-slate-800"}`}
          >
            {t === "maintenance" ? "유지보수 일정" : "런북"}
          </button>
        ))}
      </div>
      <ErrorBanner error={error} />
      {loading ? <LoadingState /> : tab === "maintenance" ? (
        <>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await createMaintenanceWindow(mwForm);
              setMwForm({ title: "", description: "", starts_at: "", ends_at: "" });
              load();
            }}
            className={`mb-6 ${cardClass}`}
          >
            <h2 className="mb-4 font-semibold">유지보수 등록</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm sm:col-span-2">
                <span className="text-slate-600">제목</span>
                <input required value={mwForm.title} onChange={(e) => setMwForm({ ...mwForm, title: e.target.value })} className={inputClass} />
              </label>
              <label className="block text-sm">
                <span className="text-slate-600">시작</span>
                <input required type="datetime-local" value={mwForm.starts_at} onChange={(e) => setMwForm({ ...mwForm, starts_at: e.target.value })} className={inputClass} />
              </label>
              <label className="block text-sm">
                <span className="text-slate-600">종료</span>
                <input required type="datetime-local" value={mwForm.ends_at} onChange={(e) => setMwForm({ ...mwForm, ends_at: e.target.value })} className={inputClass} />
              </label>
              <label className="block text-sm sm:col-span-2">
                <span className="text-slate-600">설명</span>
                <textarea value={mwForm.description} onChange={(e) => setMwForm({ ...mwForm, description: e.target.value })} className={inputClass} rows={2} />
              </label>
            </div>
            <button type="submit" className={`mt-4 ${btnPrimary}`}>등록</button>
          </form>
          {windows.length === 0 ? <EmptyState message="유지보수 일정이 없습니다." /> : (
            <div className="space-y-4">
              {windows.map((w) => (
                <article key={w.id} className={cardClass}>
                  <div className="flex justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <StatusDot status={w.status} />
                        <h2 className="font-semibold">{w.title}</h2>
                      </div>
                      {w.description && <p className="mt-1 text-sm text-slate-500">{w.description}</p>}
                      <p className="mt-1 text-xs text-slate-400">{formatDate(w.starts_at)} ~ {formatDate(w.ends_at)}</p>
                    </div>
                    <button onClick={async () => { await deleteMaintenanceWindow(w.id); load(); }} className={btnDanger}>삭제</button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await createRunbook(rbForm);
              setRbForm({ title: "", category: "operations", content: "" });
              load();
            }}
            className={`mb-6 ${cardClass}`}
          >
            <h2 className="mb-4 font-semibold">런북 등록</h2>
            <div className="grid gap-4">
              <label className="block text-sm">
                <span className="text-slate-600">제목</span>
                <input required value={rbForm.title} onChange={(e) => setRbForm({ ...rbForm, title: e.target.value })} className={inputClass} />
              </label>
              <label className="block text-sm">
                <span className="text-slate-600">내용</span>
                <textarea required value={rbForm.content} onChange={(e) => setRbForm({ ...rbForm, content: e.target.value })} className={inputClass} rows={5} />
              </label>
            </div>
            <button type="submit" className={`mt-4 ${btnPrimary}`}>등록</button>
          </form>
          {runbooks.length === 0 ? <EmptyState message="런북이 없습니다." /> : (
            <div className="space-y-4">
              {runbooks.map((rb) => (
                <article key={rb.id} className={cardClass}>
                  <div className="flex justify-between">
                    <div>
                      <h2 className="font-semibold">{rb.title}</h2>
                      <pre className="mt-2 whitespace-pre-wrap text-sm text-slate-500">{rb.content}</pre>
                    </div>
                    <button onClick={async () => { await deleteRunbook(rb.id); load(); }} className={btnDanger}>삭제</button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </PageLayout>
  );
}
