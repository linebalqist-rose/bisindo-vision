
import type { Metadata } from "next";
import type { ReactNode } from "react";

import {
  Plus_Jakarta_Sans,
  Geist_Mono,
} from "next/font/google";

import Navbar from "../components/navbar";
import Footer from "../components/footer";

import "./globals.css";

/* ========================================
   TYPOGRAPHY
======================================== */

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

/* ========================================
   WEBSITE METADATA
======================================== */

export const metadata: Metadata = {
  title: {
    default: "BISINDO Vision — Bahasa Isyarat ke Teks",
    template: "%s | BISINDO Vision",
  },

  description:
    "Kenali alfabet Bahasa Isyarat Indonesia melalui kamera dan ubah menjadi teks secara langsung dengan BISINDO Vision.",

  applicationName: "BISINDO Vision",

  keywords: [
    "BISINDO",
    "Bahasa Isyarat Indonesia",
    "Penerjemah Bahasa Isyarat",
    "Bahasa Isyarat ke Teks",
    "Komunikasi Inklusif",
    "Aksesibilitas",
    "Sign Language Recognition",
  ],

  openGraph: {
    title: "BISINDO Vision",

    description:
      "Setiap isyarat punya arti. Kenali alfabet BISINDO dan ubah menjadi teks secara langsung.",

    type: "website",

    locale: "id_ID",

    siteName: "BISINDO Vision",
  },
};

/* ========================================
   ROOT LAYOUT
======================================== */

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html
      lang="id"
      className={`${jakarta.variable} ${geistMono.variable} antialiased`}
    >

      <body className="flex min-h-screen flex-col bg-background font-sans text-foreground">

        {/* ACCESSIBILITY */}

        <a
          href="#main-content"
          className="fixed left-4 top-4 z-[100] -translate-y-24 rounded-lg bg-teal-700 px-4 py-3 text-sm font-semibold text-white focus:translate-y-0"
        >

          Lewati ke konten utama

        </a>

        {/* NAVIGATION */}

        <Navbar />

        {/* PAGE CONTENT */}

        <div
          id="main-content"
          tabIndex={-1}
          className="flex-1"
        >

          {children}

        </div>

        {/* FOOTER */}

        <Footer />

      </body>

    </html>
  );
}
