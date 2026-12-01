
import Link from "next/link";
import { Hand, Heart } from "lucide-react";

export default function Footer() {
  return (
    <footer className="border-t border-border bg-surface text-foreground">

      <div className="site-container py-6">

        <div className="flex flex-col items-center justify-between gap-5 md:flex-row">

          {/* BRAND */}

          <Link
            href="/"
            className="flex items-center gap-3"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700 text-white">
              <Hand size={20} />
            </div>

            <span className="font-bold tracking-tight text-foreground">
              BISINDO
              <span className="text-primary"> Vision</span>
            </span>
          </Link>

          {/* TAGLINE */}

          <p className="flex items-center gap-2 text-center text-xs text-muted">
            <Heart
              size={14}
              className="shrink-0 text-primary"
            />

            Untuk komunikasi yang lebih inklusif.
          </p>

          {/* COPYRIGHT */}

          <p className="text-xs text-muted">
            © 2026 BISINDO Vision.
          </p>

        </div>

      </div>

    </footer>
  );
}
