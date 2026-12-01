
"use client";

import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  AnimatePresence,
  motion,
  useReducedMotion,
} from "motion/react";

import Sidebar from "./sidebar";
import Header from "./header";

export default function DashboardShell({
  children,
}: {
  children: ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] =
    useState(false);

  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!sidebarOpen) return;

    function handleKeyDown(
      event: KeyboardEvent
    ) {
      if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    }

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, [sidebarOpen]);

  return (
    <div className="min-h-screen bg-background">

      {/* Desktop sidebar */}
      <div className="fixed inset-y-0 left-0 z-40 hidden w-[260px] lg:block">
        <Sidebar />
      </div>

      {/* Mobile sidebar */}
      <AnimatePresence>

        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">

            {/* Backdrop */}
            <motion.button
              type="button"
              aria-label="Tutup menu navigasi"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{
                duration: reduceMotion
                  ? 0
                  : 0.2,
              }}
              onClick={() =>
                setSidebarOpen(false)
              }
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            />

            {/* Sidebar drawer */}
            <motion.div
              initial={{
                x: reduceMotion ? 0 : "-100%",
              }}
              animate={{ x: 0 }}
              exit={{
                x: reduceMotion ? 0 : "-100%",
              }}
              transition={{
                duration: reduceMotion
                  ? 0
                  : 0.25,
                ease: "easeOut",
              }}
              className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] shadow-2xl"
            >
              <Sidebar
                onClose={() =>
                  setSidebarOpen(false)
                }
              />
            </motion.div>

          </div>
        )}

      </AnimatePresence>

      {/* Main workspace */}
      <div className="flex min-h-screen min-w-0 flex-col lg:ml-[260px]">

        <Header
          onMenuClick={() =>
            setSidebarOpen(true)
          }
        />

        <div className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">

          <div className="mx-auto w-full max-w-[1600px]">
            {children}
          </div>

        </div>

        {/* Footer */}
        <footer className="border-t border-border px-6 py-4">

          <div className="flex flex-col items-center justify-between gap-2 text-xs text-muted sm:flex-row">

            <span>
              BISINDO Vision — Computer Vision Research
            </span>

            <span>
              MediaPipe + Random Forest V3
            </span>

          </div>

        </footer>

      </div>

    </div>
  );
}
