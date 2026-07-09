"use client";

import { useCallback, useEffect, useState } from "react";
import PageLayout from "@/components/layouts/PageLayout";
import { ErrorBanner, LoadingState, EmptyState, cardClass, inputClass, btnPrimary, btnDanger, StatusDot } from "@/components/ui";
import { fetchBackupRecords, createBackupRecord, deleteBackupRecord, fetchSites, type BackupRecord, type Site } from "@/lib/api";
import { formatDate } from "@/lib/constants";

export default function BackupsPage() {
  const [records, setRecords] = useState<BackupRecord[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", type: "full", size: "", site_id: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [b, s] = await Promise.all([fetchBackupRecords(), fetchSites()]);
      setRecords(b.data);
      setSites(s.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "로드 실패");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const successCount = records.filter((r) => r.status === "success").length;

  return (
    <PageLayout title="백업·복구 관리" description="백업 이력과 복구 상태를 관리합니다.">
      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <div className={cardClass}>
          <p className="text-xs text-slate-500">총 백업</p>
          <p className="text-2xl font-bold">{records.length}</p>
        </div>
        <div className={cardClass}>
          <p className="text-xs text-slate-500">성공</p>
          <p className="text-2xl font-bold text-emerald-600">{successCount}</p>
        </div>
      </div>

      <div className="mb-6 flex justify-end">
        <button onClick={() => setShowForm(!showForm)} className={btnPrimary}>
          {showForm ? "닫기" : "+ 백업 기록"}
        </button>
      </div>
      <ErrorBanner error={error} />

      {showForm && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createBackupRecord({
              name: form.name,
              type: form.type,
              size: form.size || null,
              site_id: form.site_id ? Number(form.site_id) : null,
            });
            setForm({ name: "", type: "full", size: "", site_id: "" });
            setShowForm(false);
            load();
          }}
          className={`mb-6 ${cardClass}`}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm"><span className="text-slate-600">이름</span>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
            </label>
            <label className="block text-sm"><span className="text-slate-600">유형</span>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={inputClass}>
                <option value="full">전체</option>
                <option value="incremental">증분</option>
                <option value="snapshot">스냅샷</option>
              </select>
            </label>
            <label className="block text-sm"><span className="text-slate-600">크기</span>
              <input value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} className={inputClass} placeholder="2.5 GB" />
            </label>
            <label className="block text-sm"><span className="text-slate-600">사이트</span>
              <select value={form.site_id} onChange={(e) => setForm({ ...form, site_id: e.target.value })} className={inputClass}>
                <option value="">없음</option>
                {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
          </div>
          <button type="submit" className={`mt-4 ${btnPrimary}`}>등록</button>
        </form>
      )}

      {loading ? <LoadingState /> : records.length === 0 ? (
        <EmptyState message="백업 기록이 없습니다." />
      ) : (
        <div className="space-y-4">
          {records.map((r) => (
            <article key={r.id} className={cardClass}>
              <div className="flex justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <StatusDot status={r.status} />
                    <h2 className="font-semibold">{r.name}</h2>
                    <span className="text-xs text-slate-400">{r.type}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-500">
                    {r.site?.name && `${r.site.name} · `}{r.size && `${r.size} · `}{formatDate(r.backed_up_at)}
                  </p>
                </div>
                <button onClick={async () => { if (confirm("삭제?")) { await deleteBackupRecord(r.id); load(); } }} className={btnDanger}>삭제</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </PageLayout>
  );
}
