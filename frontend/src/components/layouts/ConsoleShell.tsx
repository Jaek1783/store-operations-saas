"use client";

import { usePathname } from "next/navigation";
import Sidebar from "./Sidebar";

type ConsoleShellProps = {
  children: React.ReactNode;
};

export default function ConsoleShell({ children }: ConsoleShellProps) {
  const pathname = usePathname();

  return (
    <>
      <Sidebar />
      <div key={pathname} className="ml-[200px] min-h-screen">
        {children}
      </div>
    </>
  );
}
