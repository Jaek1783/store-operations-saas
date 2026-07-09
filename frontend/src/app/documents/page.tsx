"use client";

import { useCallback, useEffect, useState } from "react";
import PageLayout from "@/components/layouts/PageLayout";
import { ErrorBanner, LoadingState, EmptyState, cardClass, inputClass, btnPrimary, btnDanger } from "@/components/ui";
import { fetchDocuments, createDocument, deleteDocument, type Document } from "@/lib/api";
import { formatDateShort } from "@/lib/constants";

const CATEGORIES: Record<string, string> = {
  design: "설계",
  operations: "운영",
  general: "일반",
  api: "API",
};

export default function DocumentsPage() {
  const [docs, setDocs] = useState<Document[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", category: "general", content: "", url: "", version: "1.0" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchDocuments();
      setDocs(res.data);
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
      await createDocument(form);
      setForm({ title: "", category: "general", content: "", url: "", version: "1.0" });
      setShowForm(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "등록 실패");
    }
  };

  return (
    <PageLayout title="문서·산출물 관리" description="기술 문서와 산출물을 관리합니다.">
      <div className="mb-6 flex justify-end">
        <button onClick={() => setShowForm(!showForm)} className={btnPrimary}>
          {showForm ? "닫기" : "+ 문서 등록"}
        </button>
      </div>
      <ErrorBanner error={error} />

      {showForm && (
        <form onSubmit={handleCreate} className={`mb-6 ${cardClass}`}>
          <h2 className="mb-4 font-semibold">새 문서</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm sm:col-span-2">
              <span className="text-slate-600">제목</span>
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} />
            </label>
            <label className="block text-sm">
              <span className="text-slate-600">카테고리</span>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputClass}>
                {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-slate-600">버전</span>
              <input value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} className={inputClass} />
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="text-slate-600">URL (선택)</span>
              <input type="url" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} className={inputClass} />
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="text-slate-600">내용</span>
              <textarea value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className={inputClass} rows={4} />
            </label>
          </div>
          <button type="submit" className={`mt-4 ${btnPrimary}`}>등록</button>
        </form>
      )}

      {loading ? <LoadingState /> : docs.length === 0 ? (
        <EmptyState message="등록된 문서가 없습니다." />
      ) : (
        <div className="space-y-4">
          {docs.map((doc) => (
            <article key={doc.id} className={cardClass}>
              <div className="flex justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-semibold text-slate-900 dark:text-white">{doc.title}</h2>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-700">
                      {CATEGORIES[doc.category] ?? doc.category}
                    </span>
                    <span className="text-xs text-slate-400">v{doc.version}</span>
                  </div>
                  {doc.content && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-500">{doc.content}</p>}
                  {doc.url && (
                    <a href={doc.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-sm text-blue-600 hover:underline">
                      {doc.url}
                    </a>
                  )}
                  <p className="mt-1 text-xs text-slate-400">{formatDateShort(doc.created_at)}</p>
                </div>
                <button onClick={async () => { if (confirm("삭제?")) { await deleteDocument(doc.id); load(); } }} className={btnDanger}>삭제</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </PageLayout>
  );
}
