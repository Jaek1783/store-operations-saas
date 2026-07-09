"use client";

import { useCallback, useEffect, useState } from "react";
import PageLayout from "@/components/layouts/PageLayout";
import { ErrorBanner, LoadingState, EmptyState, cardClass, inputClass, btnPrimary, btnDanger } from "@/components/ui";
import { fetchContracts, createContract, deleteContract, type Contract } from "@/lib/api";
import { formatDateShort } from "@/lib/constants";

export default function CostsPage() {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "", vendor: "", amount: "", starts_at: "", ends_at: "", notes: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchContracts();
      setContracts(res.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "로드 실패");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const expiring = contracts.filter((c) => {
    const days = (new Date(c.ends_at).getTime() - Date.now()) / 86400000;
    return days >= 0 && days <= 30;
  });

  const totalAmount = contracts.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);

  return (
    <PageLayout title="비용·계약 관리" description="서비스 계약과 비용을 관리합니다.">
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className={cardClass}>
          <p className="text-xs text-slate-500">등록 계약</p>
          <p className="text-2xl font-bold">{contracts.length}</p>
        </div>
        <div className={cardClass}>
          <p className="text-xs text-slate-500">총 계약 금액</p>
          <p className="text-2xl font-bold">{totalAmount.toLocaleString()}원</p>
        </div>
        <div className={cardClass}>
          <p className="text-xs text-slate-500">만료 임박</p>
          <p className="text-2xl font-bold text-amber-600">{expiring.length}</p>
        </div>
      </div>

      <div className="mb-6 flex justify-end">
        <button onClick={() => setShowForm(!showForm)} className={btnPrimary}>
          {showForm ? "닫기" : "+ 계약 등록"}
        </button>
      </div>
      <ErrorBanner error={error} />

      {showForm && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createContract({ ...form, amount: form.amount || null });
            setForm({ name: "", vendor: "", amount: "", starts_at: "", ends_at: "", notes: "" });
            setShowForm(false);
            load();
          }}
          className={`mb-6 ${cardClass}`}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm"><span className="text-slate-600">계약명</span>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
            </label>
            <label className="block text-sm"><span className="text-slate-600">공급업체</span>
              <input required value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} className={inputClass} />
            </label>
            <label className="block text-sm"><span className="text-slate-600">금액 (원)</span>
              <input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className={inputClass} />
            </label>
            <label className="block text-sm"><span className="text-slate-600">시작일</span>
              <input required type="date" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} className={inputClass} />
            </label>
            <label className="block text-sm"><span className="text-slate-600">종료일</span>
              <input required type="date" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} className={inputClass} />
            </label>
          </div>
          <button type="submit" className={`mt-4 ${btnPrimary}`}>등록</button>
        </form>
      )}

      {loading ? <LoadingState /> : contracts.length === 0 ? (
        <EmptyState message="등록된 계약이 없습니다." />
      ) : (
        <div className="space-y-4">
          {contracts.map((c) => {
            const daysLeft = Math.ceil((new Date(c.ends_at).getTime() - Date.now()) / 86400000);
            return (
              <article key={c.id} className={cardClass}>
                <div className="flex justify-between">
                  <div>
                    <h2 className="font-semibold">{c.name}</h2>
                    <p className="text-sm text-slate-500">{c.vendor}</p>
                    <p className="mt-1 text-sm">
                      {c.amount ? `${Number(c.amount).toLocaleString()} ${c.currency}` : "금액 미정"}
                      {" · "}{formatDateShort(c.starts_at)} ~ {formatDateShort(c.ends_at)}
                    </p>
                    {daysLeft <= 30 && daysLeft >= 0 && (
                      <p className="mt-1 text-xs text-amber-600">만료 {daysLeft}일 전</p>
                    )}
                  </div>
                  <button onClick={async () => { if (confirm("삭제?")) { await deleteContract(c.id); load(); } }} className={btnDanger}>삭제</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </PageLayout>
  );
}
