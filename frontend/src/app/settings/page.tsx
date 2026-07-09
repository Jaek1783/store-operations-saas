"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import PageLayout from "@/components/layouts/PageLayout";
import { ErrorBanner, LoadingState, cardClass, inputClass, btnPrimary } from "@/components/ui";
import { fetchSettings, updateSettings, uploadBranding, fetchPing } from "@/lib/api";
import { DEFAULT_LOGO, DEFAULT_FAVICON } from "@/lib/branding";
import { formatDate } from "@/lib/constants";

function ImageUploadField({
  label,
  description,
  hint,
  currentUrl,
  previewUrl,
  accept,
  onFileChange,
}: {
  label: string;
  description: string;
  hint: string;
  currentUrl?: string | null;
  previewUrl?: string | null;
  accept: string;
  onFileChange: (file: File | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const displayUrl = previewUrl ?? currentUrl;

  return (
    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-600">
      <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{label}</p>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
      <div className="mt-3 flex items-center gap-4">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-600">
          {displayUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={displayUrl} alt={label} className="h-full w-full object-contain" />
          ) : (
            <span className="text-xs text-slate-400">없음</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <input
            ref={inputRef}
            type="file"
            accept={accept}
            className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white dark:text-slate-300 dark:file:bg-white dark:file:text-slate-900"
            onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
          />
          <p className="mt-2 text-xs text-slate-400">{hint}</p>
        </div>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [ping, setPing] = useState<{ app: string; framework: string; time: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [brandingSaved, setBrandingSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [faviconFile, setFaviconFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [faviconPreview, setFaviconPreview] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, p] = await Promise.all([fetchSettings(), fetchPing()]);
      setSettings(s.data);
      setPing(p);
    } catch (e) {
      setError(e instanceof Error ? e.message : "로드 실패");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!logoFile) {
      setLogoPreview(null);
      return;
    }
    const url = URL.createObjectURL(logoFile);
    setLogoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [logoFile]);

  useEffect(() => {
    if (!faviconFile) {
      setFaviconPreview(null);
      return;
    }
    const url = URL.createObjectURL(faviconFile);
    setFaviconPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [faviconFile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await updateSettings(settings);
      setSettings(res.data);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "저장 실패");
    }
  };

  const handleBrandingSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logoFile && !faviconFile) {
      setError("로고 또는 favicon 이미지를 선택해 주세요.");
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const res = await uploadBranding({ logo: logoFile ?? undefined, favicon: faviconFile ?? undefined });
      setSettings(res.data);
      setLogoFile(null);
      setFaviconFile(null);
      setBrandingSaved(true);
      window.dispatchEvent(new Event("branding-updated"));
      setTimeout(() => setBrandingSaved(false), 2000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "이미지 저장 실패");
    } finally {
      setUploading(false);
    }
  };

  const logoUrl = settings.logo_url || DEFAULT_LOGO;
  const faviconUrl = settings.favicon_url || DEFAULT_FAVICON;

  return (
    <PageLayout title="시스템 설정" description="콘솔 전역 설정을 구성합니다.">
      <ErrorBanner error={error} />
      {loading ? (
        <LoadingState />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={handleSave} className={cardClass}>
            <h2 className="mb-4 font-semibold">일반 설정</h2>
            <div className="space-y-4">
              <label className="block text-sm">
                <span className="text-slate-600">콘솔 이름</span>
                <input
                  value={settings.console_name ?? ""}
                  onChange={(e) => setSettings({ ...settings, console_name: e.target.value })}
                  className={inputClass}
                />
              </label>
              <label className="block text-sm">
                <span className="text-slate-600">시간대</span>
                <select
                  value={settings.timezone ?? "Asia/Seoul"}
                  onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                  className={inputClass}
                >
                  <option value="Asia/Seoul">Asia/Seoul (KST)</option>
                  <option value="UTC">UTC</option>
                  <option value="America/New_York">America/New_York (EST)</option>
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-slate-600">로그 보존 기간 (일)</span>
                <input
                  type="number"
                  value={settings.log_retention_days ?? "90"}
                  onChange={(e) => setSettings({ ...settings, log_retention_days: e.target.value })}
                  className={inputClass}
                />
              </label>
              <label className="block text-sm">
                <span className="text-slate-600">테마</span>
                <select
                  value={settings.theme ?? "system"}
                  onChange={(e) => setSettings({ ...settings, theme: e.target.value })}
                  className={inputClass}
                >
                  <option value="system">시스템</option>
                  <option value="light">라이트</option>
                  <option value="dark">다크</option>
                </select>
              </label>
            </div>
            <div className="mt-6 flex items-center gap-3">
              <button type="submit" className={btnPrimary}>저장</button>
              {saved && <span className="text-sm text-emerald-600">저장됨</span>}
            </div>
          </form>

          <form onSubmit={handleBrandingSave} className={cardClass}>
            <h2 className="mb-1 font-semibold">로고 · Favicon</h2>
            <p className="mb-4 text-xs text-slate-500">
              사이드바 로고와 브라우저 탭 아이콘을 업로드합니다. 새 파일을 선택한 뒤 저장하면 기존 이미지가 교체됩니다.
            </p>
            <div className="space-y-4">
              <ImageUploadField
                label="로고 이미지"
                description="사이드바 상단에 표시되는 브랜드 로고입니다."
                hint="PNG · JPG · WebP, 최대 5MB. 투명 배경 권장."
                currentUrl={logoUrl}
                previewUrl={logoPreview}
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onFileChange={setLogoFile}
              />
              <ImageUploadField
                label="Favicon"
                description="브라우저 탭에 표시되는 아이콘입니다."
                hint="ICO · PNG · SVG, 정사각형 권장, 최대 2MB."
                currentUrl={faviconUrl}
                previewUrl={faviconPreview}
                accept="image/x-icon,image/png,image/svg+xml,image/jpeg,image/webp,.ico"
                onFileChange={setFaviconFile}
              />
            </div>
            <div className="mt-6 flex items-center gap-3">
              <button type="submit" className={btnPrimary} disabled={uploading || (!logoFile && !faviconFile)}>
                {uploading ? "업로드 중..." : "이미지 저장"}
              </button>
              {brandingSaved && <span className="text-sm text-emerald-600">저장됨</span>}
            </div>
          </form>

          <form onSubmit={handleSave} className={cardClass}>
            <h2 className="mb-4 font-semibold">Cloudflare R2</h2>
            <p className="mb-4 text-xs text-slate-500">
              R2 버킷 용량 조회에 사용됩니다. Cloudflare 대시보드 → API 토큰에서 R2 읽기 권한으로 발급하세요.
            </p>
            <div className="space-y-4">
              <label className="block text-sm">
                <span className="text-slate-600">Account ID</span>
                <input
                  value={settings.cloudflare_account_id ?? ""}
                  onChange={(e) => setSettings({ ...settings, cloudflare_account_id: e.target.value })}
                  className={inputClass}
                  placeholder="5e65187305bd781e92d2942893124f5b"
                />
              </label>
              <label className="block text-sm">
                <span className="text-slate-600">API Token</span>
                <input
                  type="password"
                  value={settings.cloudflare_api_token ?? ""}
                  onChange={(e) => setSettings({ ...settings, cloudflare_api_token: e.target.value })}
                  className={inputClass}
                  placeholder="변경 시에만 입력"
                />
              </label>
            </div>
            <div className="mt-6 flex items-center gap-3">
              <button type="submit" className={btnPrimary}>저장</button>
            </div>
          </form>

          <div className={cardClass}>
            <h2 className="mb-4 font-semibold">시스템 정보</h2>
            {ping && (
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between border-b border-slate-100 pb-2 dark:border-slate-700">
                  <dt className="text-slate-500">애플리케이션</dt>
                  <dd className="font-medium">{ping.app}</dd>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2 dark:border-slate-700">
                  <dt className="text-slate-500">프레임워크</dt>
                  <dd className="font-medium">{ping.framework}</dd>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2 dark:border-slate-700">
                  <dt className="text-slate-500">서버 시간</dt>
                  <dd className="font-medium">{formatDate(ping.time)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">API 상태</dt>
                  <dd className="font-medium text-emerald-600">연결됨</dd>
                </div>
              </dl>
            )}
          </div>
        </div>
      )}
    </PageLayout>
  );
}
