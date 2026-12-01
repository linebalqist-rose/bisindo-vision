
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  Hand,
  LayoutDashboard,
  ScanLine,
  Camera,
  Database,
  ChartNoAxesCombined,
  BookOpen,
  ChevronRight,
  X,
} from "lucide-react";

import { APP_CONFIG } from "../lib/config";

const navigation = [
  {
    name: "Overview",
    href: "/",
    icon: LayoutDashboard,
    available: true,
  },
  {
    name: "Recognition",
    href: "/predict",
    icon: ScanLine,
    available: true,
  },
  {
    name: "Hand Detection",
    href: "/detect",
    icon: Camera,
    available: true,
  },
  {
    name: "Dataset",
    href: "/collect",
    icon: Database,
    available: true,
  },
  {
    name: "Evaluation",
    href: "/evaluation",
    icon: ChartNoAxesCombined,
    available: false,
  },
  {
    name: "Guide",
    href: "/guide",
    icon: BookOpen,
    available: false,
  },
];

type SidebarProps = {
  onClose?: () => void;
};

export default function Sidebar({
  onClose,
}: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside className="flex h-full w-full flex-col border-r border-border bg-surface-secondary">

      {/* Logo */}
      <div className="flex h-20 items-center gap-3 px-5">

        <Link
          href="/"
          onClick={onClose}
          className="flex min-w-0 flex-1 items-center gap-3"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-teal-950">
            <Hand size={24} />
          </div>

          <div>
            <h1 className="text-base font-bold tracking-wide">
              BISINDO
            </h1>

            <p className="text-xs tracking-[0.25em] text-muted">
              VISION
            </p>
          </div>
        </Link>

        {onClose && (
          <button
            onClick={onClose}
            aria-label="Tutup navigasi"
            className="rounded-lg p-2 text-muted hover:bg-surface-hover lg:hidden"
          >
            <X size={20} />
          </button>
        )}

      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-6">

        <p className="mb-3 px-3 text-[11px] font-semibold tracking-widest text-muted">
          WORKSPACE
        </p>

        <nav
          aria-label="Navigasi utama"
          className="space-y-1"
        >
          {navigation.map((item) => {
            const Icon = item.icon;

            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href ||
                  pathname.startsWith(
                    `${item.href}/`
                  );

            if (!item.available) {
              return (
                <div
                  key={item.href}
                  aria-disabled="true"
                  className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-muted opacity-50"
                >
                  <Icon size={19} />

                  <span className="flex-1">
                    {item.name}
                  </span>

                  <span className="text-[10px]">
                    Soon
                  </span>
                </div>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                aria-current={
                  active ? "page" : undefined
                }
                className={`group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors ${
                  active
                    ? "bg-primary-soft text-primary"
                    : "text-muted hover:bg-surface-hover hover:text-foreground"
                }`}
              >
                <Icon
                  size={19}
                  strokeWidth={1.8}
                />

                <span className="flex-1">
                  {item.name}
                </span>

                {active && (
                  <ChevronRight size={16} />
                )}
              </Link>
            );
          })}
        </nav>

      </div>

      {/* Model information */}
      <div className="p-4">

        <div className="rounded-xl border border-border bg-surface p-4">

          <p className="mb-2 text-xs text-muted">
            MODEL CONFIGURATION
          </p>

          <div className="flex items-center gap-2">

            <div className="h-2 w-2 rounded-full bg-primary" />

            <span className="text-sm font-semibold">
              Random Forest{" "}
              {APP_CONFIG.model.version}
            </span>

          </div>

          <div className="mt-4 flex justify-between text-xs">

            <span className="text-muted">
              Offline Accuracy
            </span>

            <span className="font-mono text-primary">
              {APP_CONFIG.model.accuracy}%
            </span>

          </div>

          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">

            <div
              className="h-full rounded-full bg-primary"
              style={{
                width: `${APP_CONFIG.model.accuracy}%`,
              }}
            />

          </div>

        </div>

        <p className="mt-4 text-center text-[11px] text-muted">
          BISINDO Vision v{APP_CONFIG.version}
        </p>

      </div>

    </aside>
  );
}
