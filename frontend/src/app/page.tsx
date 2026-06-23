"use client";

import { useEffect, useState } from "react";
import Sidebar from "@/components/layouts/Sidebar";

type Ping = {
  message: string;
  app: string;
  framework: string;
  time: string;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export default function Home() {
  const [data, setData] = useState<Ping | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchPing = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/api/ping`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setData((await res.json()) as Ping);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPing();
  }, []);

  const connected = !loading && !error && data?.message === "pong";

  return (
    <main className="ml-[200px] flex min-h-screen flex-col items-center justify-center gap-8 bg-gradient-to-b from-slate-50 to-slate-200 p-8 dark:from-slate-950 dark:to-slate-900">
      <Sidebar />
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl dark:bg-slate-800">
        <h1 className="mb-2 text-2xl font-bold text-slate-900 dark:text-white">
          Laravel + Next.js
        </h1>
        <p className="mb-6 text-sm text-slate-500 dark:text-slate-400">
          백엔드 API 연동 상태
        </p>

        <div className="mb-6 flex items-center gap-3">
          <span
            className={`inline-block h-3 w-3 rounded-full ${
              loading
                ? "animate-pulse bg-amber-400"
                : connected
                  ? "bg-emerald-500"
                  : "bg-red-500"
            }`}
          />
          <span className="font-medium text-slate-700 dark:text-slate-200">
            {loading ? "연결 확인 중..." : connected ? "연결됨" : "연결 실패"}
          </span>
        </div>

        {error && (
          <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            오류: {error}
          </p>
        )}

        {data && (
          <dl className="space-y-2 text-sm">
            {Object.entries(data).map(([key, value]) => (
              <div
                key={key}
                className="flex justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-700"
              >
                <dt className="font-medium text-slate-500 dark:text-slate-400">
                  {key}
                </dt>
                <dd className="text-right text-slate-900 dark:text-slate-100">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        )}

        <button
          onClick={fetchPing}
          className="mt-6 w-full rounded-lg bg-slate-900 px-4 py-2 font-medium text-white transition hover:bg-slate-700 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
        >
          다시 확인
        </button>
      </div>
    </main>
  );
}
