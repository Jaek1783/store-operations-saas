"use client";

import styles from './Sidebar.module.css';
import Link from 'next/link';

export default function Sidebar() {
  return (
    <div className={styles.sidebar}>
      <h1 className={styles.logo} ><img src="/images/logo/logo.png" alt="logo" width={100} height={100}/></h1>

      <nav className={styles.navigation}>
        <ul className={styles.menuList}>
          <li>
            <Link href="/" className={styles.menuItem}>
              대시보드
            </Link>
          </li>

          <li>
            <Link href="/projects" className={styles.menuItem}>
              프로젝트 관리
            </Link>
          </li>

          <li>
            <Link href="/applications" className={styles.menuItem}>
              애플리케이션 관리
            </Link>
          </li>

          <li>
            <Link href="/infrastructure" className={styles.menuItem}>
              인프라 관리
            </Link>
          </li>

          <li>
            <Link href="/deployments" className={styles.menuItem}>
              개발·배포 관리
            </Link>
          </li>

          <li>
            <Link href="/api-integrations" className={styles.menuItem}>
              API·외부 연동 관리
            </Link>
          </li>

          <li>
            <Link href="/operations" className={styles.menuItem}>
              운영·유지보수 관리
            </Link>
          </li>

          <li>
            <Link href="/monitoring" className={styles.menuItem}>
              모니터링·로그 관리
            </Link>
          </li>

          <li>
            <Link href="/incidents" className={styles.menuItem}>
              장애·점검 관리
            </Link>
          </li>

          <li>
            <Link href="/backups" className={styles.menuItem}>
              백업·복구 관리
            </Link>
          </li>

          <li>
            <Link href="/costs" className={styles.menuItem}>
              비용·계약 관리
            </Link>
          </li>

          <li>
            <Link href="/documents" className={styles.menuItem}>
              문서·산출물 관리
            </Link>
          </li>

          <li>
            <Link href="/security" className={styles.menuItem}>
              보안·감사 관리
            </Link>
          </li>

          <li>
            <Link href="/users" className={styles.menuItem}>
              사용자·권한 관리
            </Link>
          </li>

          <li>
            <Link href="/notifications" className={styles.menuItem}>
              알림·보고서 관리
            </Link>
          </li>

          <li>
            <Link href="/settings" className={styles.menuItem}>
              시스템 설정
            </Link>
          </li>
        </ul>
      </nav>
    </div>
  );
}