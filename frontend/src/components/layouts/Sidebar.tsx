"use client";

import styles from "./Sidebar.module.css";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchSettings } from "@/lib/api";
import { DEFAULT_LOGO } from "@/lib/branding";

const MENU_ITEMS = [
  { href: "/", label: "대시보드" },
  { href: "/projects", label: "프로젝트 관리" },
  { href: "/applications", label: "애플리케이션 관리" },
  { href: "/infrastructure", label: "인프라 관리" },
  { href: "/deployments", label: "개발·배포 관리" },
  { href: "/api-integrations", label: "API·외부 연동 관리" },
  { href: "/api-integrations/portone", label: "포트원 관리" },
  { href: "/operations", label: "운영·유지보수 관리" },
  { href: "/access-control", label: "접근·IP 관리" },
  { href: "/monitoring", label: "로그 및 장애 관리" },
  { href: "/incidents", label: "장애, 점검 이력" },
  { href: "/backups", label: "백업·복구 관리" },
  { href: "/costs", label: "비용·계약 관리" },
  { href: "/documents", label: "문서·산출물 관리" },
  { href: "/security", label: "보안·감사 관리" },
  { href: "/users", label: "사용자·권한 관리" },
  { href: "/notifications", label: "알림·보고서 관리" },
  { href: "/settings", label: "시스템 설정" },
] as const;

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const [logoUrl, setLogoUrl] = useState(DEFAULT_LOGO);

  useEffect(() => {
    const refresh = () => {
      fetchSettings()
        .then((res) => setLogoUrl(res.data.logo_url || DEFAULT_LOGO))
        .catch(() => setLogoUrl(DEFAULT_LOGO));
    };
    refresh();
    window.addEventListener("branding-updated", refresh);
    return () => window.removeEventListener("branding-updated", refresh);
  }, []);

  const navigate = (href: string) => {
    if (pathname === href) return;
    router.push(href);
  };

  return (
    <div className={styles.sidebar}>
      <h1 className={styles.logo}>
        <img src={logoUrl} alt="logo" width={100} height={100} />
      </h1>

      <nav className={styles.navigation}>
        <ul className={styles.menuList}>
          {MENU_ITEMS.map(({ href, label }) => (
            <li key={href}>
              <a
                href={href}
                className={`${styles.menuItem} ${isActive(pathname, href) ? styles.menuItemActive : ""}`}
                onClick={(event) => {
                  event.preventDefault();
                  navigate(href);
                }}
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
