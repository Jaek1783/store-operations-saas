"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import PageLayout from "@/components/layouts/PageLayout";
import {
  ErrorBanner, LoadingState, cardClass, inputClass, btnPrimary, btnDanger, StatusDot,
} from "@/components/ui";
import {
  fetchPortOneStores, createPortOneStore, updatePortOneStore, deletePortOneStore,
  fetchSites, type PortOneStore, type Site,
} from "@/lib/api";
import { formatDate } from "@/lib/constants";

type FormMode = "main" | "sub" | null;

const emptyMainForm = {
  name: "",
  store_id: "",
  channel_key: "",
  identity_channel_key: "",
  identity_api_secret: "",
  rest_api_key: "",
  rest_api_secret: "",
  api_base: "https://api.portone.io",
  environment: "live" as "test" | "live",
  site_id: "",
  is_default: false,
  notes: "",
};

type PaymentChannelFormRow = { name: string; code: string; channel_key: string };

const emptyPaymentChannel = (): PaymentChannelFormRow => ({ name: "", code: "", channel_key: "" });

const emptySubForm = {
  parent_id: "",
  sub_store_code: "",
  payment_channels: [emptyPaymentChannel()] as PaymentChannelFormRow[],
  name: "",
  site_id: "",
  notes: "",
};

function paymentChannelsFromStore(store: PortOneStore): PaymentChannelFormRow[] {
  if (store.payment_channels_list.length > 0) {
    return store.payment_channels_list.map((ch) => ({
      name: ch.name,
      code: ch.code,
      channel_key: ch.has_channel_key ? "********" : "",
    }));
  }
  return [emptyPaymentChannel()];
}

function KeyStatus({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div>
      <dt className="text-slate-400">{label}</dt>
      <dd className={`font-medium ${ok ? "text-emerald-600" : "text-amber-600"}`}>
        {ok ? "설정됨" : "미설정"}
      </dd>
    </div>
  );
}

function StoreActions({
  store,
  onEdit,
  onDelete,
}: {
  store: PortOneStore;
  onEdit: (store: PortOneStore) => void;
  onDelete: (store: PortOneStore) => void;
}) {
  return (
    <div className="flex shrink-0 flex-col gap-2">
      <button
        onClick={() => onEdit(store)}
        className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700"
      >
        수정
      </button>
      <button onClick={() => onDelete(store)} className={btnDanger}>
        삭제
      </button>
    </div>
  );
}

export default function PortOneStoresPage() {
  const [stores, setStores] = useState<PortOneStore[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formMode, setFormMode] = useState<FormMode>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [mainForm, setMainForm] = useState(emptyMainForm);
  const [subForm, setSubForm] = useState(emptySubForm);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [p, s] = await Promise.all([fetchPortOneStores(), fetchSites()]);
      setStores(p.data);
      setSites(s.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "로드 실패");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const mainStores = stores.filter((s) => s.is_main_store);
  const subStores = stores.filter((s) => s.is_sub_store);
  const defaultStore = mainStores.find((s) => s.is_default);

  const resetForm = () => {
    setMainForm(emptyMainForm);
    setSubForm(emptySubForm);
    setEditingId(null);
    setFormMode(null);
  };

  const openMainForm = () => {
    setEditingId(null);
    setMainForm({ ...emptyMainForm, is_default: mainStores.length === 0 });
    setFormMode("main");
  };

  const openSubForm = (parentId?: number) => {
    setEditingId(null);
    setSubForm({
      ...emptySubForm,
      parent_id: parentId ? String(parentId) : mainStores[0] ? String(mainStores[0].id) : "",
    });
    setFormMode("sub");
  };

  const startEditMain = (store: PortOneStore) => {
    setEditingId(store.id);
    setMainForm({
      name: store.name,
      store_id: store.store_id ?? "",
      channel_key: store.has_channel_key ? "********" : "",
      identity_channel_key: store.has_identity_channel_key ? "********" : "",
      identity_api_secret: store.has_identity_api_secret ? "********" : "",
      rest_api_key: store.has_rest_api_key ? "********" : "",
      rest_api_secret: store.has_rest_api_secret ? "********" : "",
      api_base: store.api_base,
      environment: store.environment,
      site_id: store.site_id ? String(store.site_id) : "",
      is_default: store.is_default,
      notes: store.notes ?? "",
    });
    setFormMode("main");
  };

  const startEditSub = (store: PortOneStore) => {
    setEditingId(store.id);
    setSubForm({
      parent_id: store.parent_id ? String(store.parent_id) : "",
      sub_store_code: store.sub_store_code ?? "",
      payment_channels: paymentChannelsFromStore(store),
      name: store.name,
      site_id: store.site_id ? String(store.site_id) : "",
      notes: store.notes ?? "",
    });
    setFormMode("sub");
  };

  const handleDelete = async (store: PortOneStore) => {
    const label = store.is_sub_store ? "하위상점" : "대표상점";
    if (!confirm(`"${store.name}" ${label}을(를) 삭제할까요?`)) return;
    setError(null);
    try {
      await deletePortOneStore(store.id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "삭제 실패");
    }
  };

  const handleMainSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        name: mainForm.name.trim(),
        store_id: mainForm.store_id.trim(),
        channel_key: mainForm.channel_key || undefined,
        identity_channel_key: mainForm.identity_channel_key || undefined,
        identity_api_secret: mainForm.identity_api_secret || undefined,
        rest_api_key: mainForm.rest_api_key || undefined,
        rest_api_secret: mainForm.rest_api_secret || undefined,
        api_base: mainForm.api_base.trim() || undefined,
        environment: mainForm.environment,
        site_id: mainForm.site_id ? Number(mainForm.site_id) : null,
        is_default: mainForm.is_default,
        notes: mainForm.notes.trim() || null,
      };

      if (editingId) await updatePortOneStore(editingId, payload);
      else await createPortOneStore(payload);

      resetForm();
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "저장 실패");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        parent_id: Number(subForm.parent_id),
        sub_store_code: subForm.sub_store_code.trim(),
        payment_channels: subForm.payment_channels
          .filter((ch) => ch.name.trim() || ch.code.trim() || ch.channel_key)
          .map((ch) => ({
            name: ch.name.trim(),
            code: ch.code.trim(),
            channel_key: ch.channel_key || undefined,
          })),
        name: subForm.name.trim() || undefined,
        site_id: subForm.site_id ? Number(subForm.site_id) : null,
        notes: subForm.notes.trim() || null,
      };

      if (editingId) await updatePortOneStore(editingId, payload);
      else await createPortOneStore(payload);

      resetForm();
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "저장 실패");
    } finally {
      setSubmitting(false);
    }
  };

  const getSubStores = (mainId: number) =>
    stores.filter((s) => s.parent_id === mainId);

  return (
    <PageLayout
      title="포트원 관리"
      description="대표상점 API Key와 하위상점 코드를 등록·관리합니다. Laravel site-config API 토큰(WORMSBRO_API_TOKEN)은 모니터링 에이전트 KEY와 별도입니다."
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-slate-500">
          <Link href="/api-integrations" className="hover:text-slate-700">API·외부 연동 관리</Link>
          {" · "}
          대표 {mainStores.length} · 하위 {subStores.length}
          {defaultStore ? ` · 기본: ${defaultStore.name}` : ""}
          {saved && <span className="ml-2 text-emerald-600">저장됨</span>}
        </p>
        <div className="flex gap-2">
          {formMode && !editingId ? (
            <button onClick={resetForm} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">
              닫기
            </button>
          ) : (
            <button onClick={openMainForm} className={btnPrimary}>
              + 대표상점 등록
            </button>
          )}
        </div>
      </div>

      <ErrorBanner error={error} />

      {formMode === "main" && (
        <form onSubmit={handleMainSubmit} className={`mb-6 ${cardClass}`}>
          <h2 className="mb-1 font-semibold">{editingId ? "대표상점 수정" : "대표상점 등록"}</h2>
          <p className="mb-4 text-xs text-slate-500">
            포트원 관리자 콘솔 → 연동 정보 → 식별코드·API Keys에서 값을 확인하세요.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="text-slate-600">표시 이름</span>
              <input required value={mainForm.name} onChange={(e) => setMainForm({ ...mainForm, name: e.target.value })} className={inputClass} placeholder="포트원 대표상점 - 최재근" />
            </label>
            <label className="block text-sm">
              <span className="text-slate-600">Store ID (대표상점 · V2)</span>
              <input required value={mainForm.store_id} onChange={(e) => setMainForm({ ...mainForm, store_id: e.target.value })} className={inputClass} placeholder="store-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" />
            </label>
            <label className="block text-sm">
              <span className="text-slate-600">환경</span>
              <select value={mainForm.environment} onChange={(e) => setMainForm({ ...mainForm, environment: e.target.value as "test" | "live" })} className={inputClass}>
                <option value="live">운영 (Live)</option>
                <option value="test">테스트 (Test)</option>
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-slate-600">연결 사이트</span>
              <select value={mainForm.site_id} onChange={(e) => setMainForm({ ...mainForm, site_id: e.target.value })} className={inputClass}>
                <option value="">없음</option>
                {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-6 dark:border-slate-700">
            <h3 className="mb-1 font-semibold">본인인증 (V2)</h3>
            <p className="mb-4 text-xs text-slate-500">
              포트원 관리자 콘솔 → 연동 정보 → 채널 관리·API Keys에서 본인인증 채널 키와 V2 API Secret을 확인하세요.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm sm:col-span-2">
                <span className="text-slate-600">본인인증 채널 키 (Channel Key)</span>
                <input
                  type="password"
                  value={mainForm.identity_channel_key}
                  onChange={(e) => setMainForm({ ...mainForm, identity_channel_key: e.target.value })}
                  className={inputClass}
                  placeholder={editingId ? "변경 시에만 입력" : "channel-key-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"}
                />
              </label>
              <label className="block text-sm sm:col-span-2">
                <span className="text-slate-600">V2 API Secret</span>
                <input
                  type="password"
                  value={mainForm.identity_api_secret}
                  onChange={(e) => setMainForm({ ...mainForm, identity_api_secret: e.target.value })}
                  className={inputClass}
                  placeholder={editingId ? "변경 시에만 입력" : "V2 API Secret"}
                />
              </label>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-6 dark:border-slate-700">
            <h3 className="mb-1 font-semibold">V1 API Keys</h3>
            <p className="mb-4 text-xs text-slate-500">V1 결제 연동 시 3가지 키를 모두 등록하세요.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm sm:col-span-2">
                <span className="text-slate-600">채널 키 (Channel Key)</span>
                <input type="password" value={mainForm.channel_key} onChange={(e) => setMainForm({ ...mainForm, channel_key: e.target.value })} className={inputClass} placeholder={editingId ? "변경 시에만 입력" : "channel-key-..."} />
              </label>
              <label className="block text-sm">
                <span className="text-slate-600">REST API Key</span>
                <input type="password" value={mainForm.rest_api_key} onChange={(e) => setMainForm({ ...mainForm, rest_api_key: e.target.value })} className={inputClass} placeholder={editingId ? "변경 시에만 입력" : "0346401605685..."} />
              </label>
              <label className="block text-sm">
                <span className="text-slate-600">REST API Secret</span>
                <input type="password" value={mainForm.rest_api_secret} onChange={(e) => setMainForm({ ...mainForm, rest_api_secret: e.target.value })} className={inputClass} placeholder={editingId ? "변경 시에만 입력" : "inislyARgSC4Lqr..."} />
              </label>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm sm:col-span-2">
              <span className="text-slate-600">API Base URL</span>
              <input value={mainForm.api_base} onChange={(e) => setMainForm({ ...mainForm, api_base: e.target.value })} className={inputClass} />
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="text-slate-600">메모</span>
              <input value={mainForm.notes} onChange={(e) => setMainForm({ ...mainForm, notes: e.target.value })} className={inputClass} />
            </label>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" checked={mainForm.is_default} onChange={(e) => setMainForm({ ...mainForm, is_default: e.target.checked })} className="rounded border-slate-300" />
              <span className="text-slate-600">기본 대표상점으로 지정</span>
            </label>
          </div>

          <div className="mt-4 flex gap-2">
            <button type="submit" disabled={submitting} className={btnPrimary}>
              {submitting ? "저장 중..." : editingId ? "저장" : "등록"}
            </button>
            {editingId && (
              <button type="button" onClick={resetForm} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">취소</button>
            )}
          </div>
        </form>
      )}

      {formMode === "sub" && (
        <form onSubmit={handleSubSubmit} className={`mb-6 ${cardClass}`}>
          <h2 className="mb-1 font-semibold">{editingId ? "하위상점 수정" : "하위상점 등록"}</h2>
          <p className="mb-4 text-xs text-slate-500">
            하위상점 코드와 결제 채널(이름·코드·키)을 등록하세요. REST API Key·Secret 등은 연결된 대표상점 설정을 사용합니다.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="text-slate-600">연결 대표상점</span>
              <select
                required
                value={subForm.parent_id}
                onChange={(e) => setSubForm({ ...subForm, parent_id: e.target.value })}
                className={inputClass}
              >
                <option value="">선택하세요</option>
                {mainStores.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-slate-600">하위상점 코드</span>
              <input
                required
                value={subForm.sub_store_code}
                onChange={(e) => setSubForm({ ...subForm, sub_store_code: e.target.value })}
                className={inputClass}
                placeholder="sub-store-code-..."
              />
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="text-slate-600">표시 이름 (선택)</span>
              <input
                value={subForm.name}
                onChange={(e) => setSubForm({ ...subForm, name: e.target.value })}
                className={inputClass}
                placeholder="비워두면 대표상점명 · 하위상점코드로 자동 생성"
              />
            </label>

            <div className="sm:col-span-2">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200">결제 채널</p>
                  <p className="text-xs text-slate-500">채널 이름 · 채널 코드(PG) · 채널 키를 등록하세요. 여러 PG 채널을 추가할 수 있습니다.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSubForm({
                    ...subForm,
                    payment_channels: [...subForm.payment_channels, emptyPaymentChannel()],
                  })}
                  className="text-xs text-indigo-600 hover:text-indigo-800"
                >
                  + 채널 추가
                </button>
              </div>
              <div className="space-y-3">
                {subForm.payment_channels.map((ch, index) => (
                  <div key={index} className="rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-xs font-medium text-slate-500">채널 {index + 1}</p>
                      {subForm.payment_channels.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setSubForm({
                            ...subForm,
                            payment_channels: subForm.payment_channels.filter((_, i) => i !== index),
                          })}
                          className="text-xs text-red-600 hover:text-red-800"
                        >
                          삭제
                        </button>
                      )}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="block text-sm">
                        <span className="text-slate-600">채널 이름</span>
                        <input
                          required
                          value={ch.name}
                          onChange={(e) => {
                            const next = [...subForm.payment_channels];
                            next[index] = { ...next[index], name: e.target.value };
                            setSubForm({ ...subForm, payment_channels: next });
                          }}
                          className={inputClass}
                          placeholder="카카오페이"
                        />
                      </label>
                      <label className="block text-sm">
                        <span className="text-slate-600">채널 코드</span>
                        <input
                          required
                          value={ch.code}
                          onChange={(e) => {
                            const next = [...subForm.payment_channels];
                            next[index] = { ...next[index], code: e.target.value };
                            setSubForm({ ...subForm, payment_channels: next });
                          }}
                          className={inputClass}
                          placeholder="kakaopay.TC0ONETIME"
                        />
                      </label>
                      <label className="block text-sm">
                        <span className="text-slate-600">채널 키</span>
                        <input
                          type="password"
                          value={ch.channel_key}
                          onChange={(e) => {
                            const next = [...subForm.payment_channels];
                            next[index] = { ...next[index], channel_key: e.target.value };
                            setSubForm({ ...subForm, payment_channels: next });
                          }}
                          className={inputClass}
                          placeholder={editingId ? "변경 시에만 입력" : "channel-key-..."}
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <label className="block text-sm">
              <span className="text-slate-600">연결 사이트 (선택)</span>
              <select value={subForm.site_id} onChange={(e) => setSubForm({ ...subForm, site_id: e.target.value })} className={inputClass}>
                <option value="">없음</option>
                {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-slate-600">메모 (선택)</span>
              <input value={subForm.notes} onChange={(e) => setSubForm({ ...subForm, notes: e.target.value })} className={inputClass} />
            </label>
          </div>

          <div className="mt-4 flex gap-2">
            <button type="submit" disabled={submitting || !subForm.parent_id} className={btnPrimary}>
              {submitting ? "저장 중..." : editingId ? "저장" : "등록"}
            </button>
            {editingId && (
              <button type="button" onClick={resetForm} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">취소</button>
            )}
          </div>
        </form>
      )}

      {loading ? (
        <LoadingState />
      ) : mainStores.length === 0 && !formMode ? (
        <div className={`${cardClass} text-center`}>
          <p className="text-slate-500">등록된 대표상점이 없습니다.</p>
          <button onClick={openMainForm} className={`mt-4 ${btnPrimary}`}>+ 첫 대표상점 등록</button>
        </div>
      ) : (
        <div className="space-y-4">
          {mainStores.map((store) => {
            const children = getSubStores(store.id);
            return (
              <article key={store.id} className={cardClass}>
                <div className="flex justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusDot status={store.identity_keys_complete ? "online" : "degraded"} />
                      <h2 className="font-semibold text-slate-900 dark:text-white">{store.name}</h2>
                      <span className="rounded bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">대표상점</span>
                      {store.is_default && (
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-700">기본</span>
                      )}
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-700">
                        {store.environment === "live" ? "운영" : "테스트"}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm text-slate-500">
                      {store.site?.name && `${store.site.name} · `}
                      {formatDate(store.created_at)}
                      {children.length > 0 && ` · 하위 ${children.length}건`}
                    </p>
                    <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <dt className="text-slate-400">Store ID</dt>
                        <dd className="font-mono text-xs break-all">{store.store_id}</dd>
                      </div>
                      <KeyStatus ok={store.has_identity_channel_key} label="본인인증 채널" />
                      <KeyStatus ok={store.has_identity_api_secret} label="V2 API Secret" />
                      <KeyStatus ok={store.has_rest_api_secret} label="REST API Secret" />
                      <KeyStatus ok={store.has_channel_key} label="V1 채널 키" />
                      <KeyStatus ok={store.has_rest_api_key} label="REST API Key" />
                    </dl>
                    {store.notes && <p className="mt-2 text-xs text-slate-400">{store.notes}</p>}

                    {children.length > 0 && (
                      <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-700">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-medium text-slate-500">하위상점</p>
                          <button onClick={() => openSubForm(store.id)} className="text-xs text-indigo-600 hover:text-indigo-800">
                            + 하위상점 추가
                          </button>
                        </div>
                        {children.map((sub) => (
                          <div key={sub.id} className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-900/50">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <StatusDot status={sub.has_payment_channel_key ? "online" : "degraded"} />
                                <p className="font-medium text-sm">{sub.name}</p>
                                <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">하위상점</span>
                              </div>
                              <p className="mt-1 text-xs text-slate-500">
                                코드: <span className="font-mono">{sub.sub_store_code}</span>
                                {" · "}결제 채널 {sub.payment_channels_count}건
                                {sub.site?.name && ` · ${sub.site.name}`}
                              </p>
                              {sub.payment_channels_list.length > 0 && (
                                <ul className="mt-2 space-y-1">
                                  {sub.payment_channels_list.map((ch) => (
                                    <li key={`${ch.code}-${ch.name}`} className="text-xs text-slate-500">
                                      {ch.name} · <span className="font-mono">{ch.code}</span>
                                      {" · "}키 {ch.has_channel_key ? "설정됨" : "미설정"}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                            <div className="flex shrink-0 gap-2">
                              <button onClick={() => startEditSub(sub)} className="text-xs text-slate-600 hover:text-slate-900">수정</button>
                              <button onClick={() => handleDelete(sub)} className="text-xs text-red-600 hover:text-red-800">삭제</button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {children.length === 0 && (
                      <button onClick={() => openSubForm(store.id)} className="mt-3 text-xs text-indigo-600 hover:text-indigo-800">
                        + 이 대표상점에 하위상점 추가
                      </button>
                    )}
                  </div>
                  <StoreActions store={store} onEdit={startEditMain} onDelete={handleDelete} />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </PageLayout>
  );
}
