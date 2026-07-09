"use client";

import { useCallback, useEffect, useState } from "react";
import PageLayout from "@/components/layouts/PageLayout";
import { ErrorBanner, LoadingState, EmptyState, cardClass, inputClass, btnPrimary, btnDanger } from "@/components/ui";
import { fetchUsers, createUser, deleteUser, type AppUser } from "@/lib/api";
import { ROLE_LABELS, formatDateShort } from "@/lib/constants";

export default function UsersPage() {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "viewer" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchUsers();
      setUsers(res.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "로드 실패");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <PageLayout title="사용자·권한 관리" description="사용자 계정과 역할을 관리합니다.">
      <div className="mb-6 flex justify-end">
        <button onClick={() => setShowForm(!showForm)} className={btnPrimary}>
          {showForm ? "닫기" : "+ 사용자 등록"}
        </button>
      </div>
      <ErrorBanner error={error} />

      {showForm && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createUser(form);
            setForm({ name: "", email: "", password: "", role: "viewer" });
            setShowForm(false);
            load();
          }}
          className={`mb-6 ${cardClass}`}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm"><span className="text-slate-600">이름</span>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
            </label>
            <label className="block text-sm"><span className="text-slate-600">이메일</span>
              <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} />
            </label>
            <label className="block text-sm"><span className="text-slate-600">비밀번호</span>
              <input required type="password" minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={inputClass} />
            </label>
            <label className="block text-sm"><span className="text-slate-600">역할</span>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className={inputClass}>
                {Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
          </div>
          <button type="submit" className={`mt-4 ${btnPrimary}`}>등록</button>
        </form>
      )}

      {loading ? <LoadingState /> : users.length === 0 ? (
        <EmptyState message="등록된 사용자가 없습니다." />
      ) : (
        <div className="overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-slate-800">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 dark:border-slate-700 dark:bg-slate-900">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-slate-500">이름</th>
                <th className="px-4 py-3 text-left font-medium text-slate-500">이메일</th>
                <th className="px-4 py-3 text-left font-medium text-slate-500">역할</th>
                <th className="px-4 py-3 text-left font-medium text-slate-500">가입일</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-slate-50 dark:border-slate-700">
                  <td className="px-4 py-3 font-medium">{u.name}</td>
                  <td className="px-4 py-3 text-slate-600">{u.email}</td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-700">
                      {ROLE_LABELS[u.role] ?? u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{formatDateShort(u.created_at)}</td>
                  <td className="px-4 py-3">
                    <button onClick={async () => { if (confirm("삭제?")) { await deleteUser(u.id); load(); } }} className={btnDanger}>삭제</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PageLayout>
  );
}
