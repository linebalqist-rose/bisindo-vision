
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import {
  Hand,
  Menu,
  X,
  Languages,
  BookOpen,
} from "lucide-react";

const navigation = [
  {
    name: "Penerjemah",
    href: "/",
    icon: Languages,
  },
  {
    name: "Panduan",
    href: "/guide",
    icon: BookOpen,
  },
];

export default function Navbar() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  function isActive(href: string) {
    if (href === "/") {
      return pathname === "/" || pathname === "/predict";
    }

    return pathname === href;
  }

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-surface/95 backdrop-blur-xl">

      <div className="site-container">

        <div className="flex h-[76px] items-center justify-between gap-4">

          {/* LOGO */}

          <Link
            href="/"
            onClick={() => setMenuOpen(false)}
            className="flex shrink-0 items-center gap-3"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-700 text-white">
              <Hand size={25} />
            </div>

            <div>
              <div className="text-xl font-extrabold leading-tight tracking-tight text-foreground">
                BISINDO
                <span className="text-primary"> Vision</span>
              </div>

              <p className="mt-1 text-[10px] font-medium text-muted">
                Connecting through signs.
              </p>
            </div>
          </Link>

          {/* DESKTOP NAVIGATION */}

          <nav
            aria-label="Navigasi utama"
            className="hidden items-center gap-2 md:flex"
          >
            {navigation.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={
                  isActive(item.href) ? "page" : undefined
                }
                className={`nav-link gap-2 ${
                  isActive(item.href)
                    ? "nav-link-active"
                    : ""
                }`}
              >
                <item.icon size={17} />
                {item.name}
              </Link>
            ))}
          </nav>

          {/* MOBILE MENU */}

          <div className="md:hidden">
            <button
              type="button"
              aria-label={
                menuOpen ? "Tutup menu" : "Buka menu"
              }
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              className="btn-icon"
            >
              {menuOpen ? (
                <X size={24} />
              ) : (
                <Menu size={24} />
              )}
            </button>
          </div>

        </div>

        {/* MOBILE NAVIGATION */}

        {menuOpen && (
          <div className="md:hidden">
            <nav
              aria-label="Navigasi mobile"
              className="space-y-2 border-t border-border py-4"
            >
              {navigation.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  aria-current={
                    isActive(item.href) ? "page" : undefined
                  }
                  className={`nav-link w-full justify-start gap-3 ${
                    isActive(item.href)
                      ? "nav-link-active"
                      : ""
                  }`}
                >
                  <item.icon size={19} />
                  {item.name}
                </Link>
              ))}
            </nav>
          </div>
        )}

      </div>

    </header>
  );
}
