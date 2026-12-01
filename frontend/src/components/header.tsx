
"use client";

import {
  useEffect,
  useState,
} from "react";

import { usePathname } from "next/navigation";

import {
  Menu,
  ChevronRight,
  Cpu,
  Wifi,
  WifiOff,
  LoaderCircle,
} from "lucide-react";

import { APP_CONFIG } from "../lib/config";

const pageNames: Record<string, string> = {
  "/": "Overview",
  "/predict": "Recognition",
  "/detect": "Hand Detection",
  "/collect": "Dataset",
  "/evaluation": "Evaluation",
  "/guide": "Guide",
};

type BackendStatus =
  | "checking"
  | "online"
  | "offline";

type HeaderProps = {
  onMenuClick: () => void;
};

export default function Header({
  onMenuClick,
}: HeaderProps) {
  const pathname = usePathname();

  const [status, setStatus] =
    useState<BackendStatus>("checking");

  const pageName =
    pageNames[pathname] ?? "Workspace";

  useEffect(() => {
    let disposed = false;

    let timer:
      | ReturnType<typeof setTimeout>
      | undefined;

    let controller:
      | AbortController
      | undefined;

    async function checkBackend() {
      controller = new AbortController();

      const timeout = setTimeout(() => {
        controller?.abort();
      }, 4000);

      try {
        const response = await fetch(
          `${APP_CONFIG.apiUrl}/health`,
          {
            cache: "no-store",
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error(
            "Backend unavailable"
          );
        }

        if (!disposed) {
          setStatus("online");
        }
      } catch {
        if (!disposed) {
          setStatus("offline");
        }
      } finally {
        clearTimeout(timeout);

        if (!disposed) {
          timer = setTimeout(
            checkBackend,
            10000
          );
        }
      }
    }

    void checkBackend();

    return () => {
      disposed = true;

      if (timer) {
        clearTimeout(timer);
      }

      controller?.abort();
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between gap-3 border-b border-border bg-background/90 px-4 backdrop-blur-xl sm:px-6">

      {/* Breadcrumb */}
      <div className="flex min-w-0 items-center gap-3">

        <button
          onClick={onMenuClick}
          aria-label="Buka navigasi"
          className="rounded-lg border border-border p-2 text-muted transition-colors hover:bg-surface lg:hidden"
        >
          <Menu size={21} />
        </button>

        <div className="flex min-w-0 items-center gap-2 text-sm">

          <span className="hidden text-muted sm:inline">
            Workspace
          </span>

          <ChevronRight
            size={15}
            className="hidden text-muted sm:block"
          />

          <span className="truncate font-medium">
            {pageName}
          </span>

        </div>

      </div>

      {/* System status */}
      <div className="flex shrink-0 items-center gap-3">

        <div
          role="status"
          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
            status === "online"
              ? "border-success/20 bg-success/10 text-success"
              : status === "offline"
                ? "border-danger/20 bg-danger/10 text-danger"
                : "border-border bg-surface text-muted"
          }`}
        >
          {status === "checking" ? (
            <LoaderCircle
              size={15}
              className="animate-spin"
            />
          ) : status === "online" ? (
            <Wifi size={15} />
          ) : (
            <WifiOff size={15} />
          )}

          <span className="hidden sm:inline">
            {status === "checking"
              ? "Connecting..."
              : status === "online"
                ? "Backend Online"
                : "Backend Offline"}
          </span>

          <span className="sr-only sm:hidden">
            Backend {status}
          </span>

        </div>

        {/* Model badge */}
        <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary">

          <Cpu size={15} />

          RF {APP_CONFIG.model.version}

        </div>

      </div>

    </header>
  );
}
