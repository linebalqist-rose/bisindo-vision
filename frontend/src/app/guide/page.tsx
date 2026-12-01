
import type { Metadata } from "next";
import Link from "next/link";

import {
  Camera,
  Hand,
  Type,
  BookOpen,
  ArrowRight,
  Lightbulb,
  Space,
  Delete,
  Copy,
  Trash2,
  ScanLine,
  CheckCircle2,
} from "lucide-react";

import { APP_CONFIG } from "../../lib/config";

export const metadata: Metadata = {
  title: "Panduan Penggunaan",
  description:
    "Panduan menggunakan penerjemah bahasa isyarat BISINDO Vision.",
};

const steps = [
  {
    number: "01",
    icon: Camera,
    title: "Aktifkan kamera",
    description:
      "Buka halaman penerjemah, tekan tombol Aktifkan Kamera, kemudian izinkan akses kamera perangkatmu.",
  },
  {
    number: "02",
    icon: Hand,
    title: "Peragakan bahasa isyarat",
    description:
      "Posisikan tangan di depan kamera dan peragakan huruf BISINDO. Tahan gestur hingga huruf berhasil dikenali.",
  },
  {
    number: "03",
    icon: Type,
    title: "Bentuk kata dan kalimat",
    description:
      "Huruf yang dikenali akan otomatis masuk ke hasil teks. Lanjutkan dengan huruf berikutnya untuk membentuk kata.",
  },
];

const controls = [
  {
    icon: Space,
    title: "Spasi",
    description: "Memberikan jarak antar kata.",
  },
  {
    icon: Delete,
    title: "Hapus Huruf",
    description: "Menghapus karakter terakhir.",
  },
  {
    icon: Copy,
    title: "Salin Teks",
    description: "Menyalin seluruh hasil teks.",
  },
  {
    icon: Trash2,
    title: "Hapus Semua",
    description: "Mengosongkan hasil penerjemahan.",
  },
  {
    icon: ScanLine,
    title: "Tampilkan Garis",
    description:
      "Menampilkan garis pelacakan tangan pada kamera.",
  },
];

const tips = [
  "Gunakan kamera di tempat dengan pencahayaan yang cukup.",
  "Pastikan seluruh bagian tangan terlihat oleh kamera.",
  "Hindari gerakan tangan yang terlalu cepat.",
  "Tahan setiap gestur hingga huruf berhasil dikenali.",
  "Untuk mengulang huruf yang sama, turunkan tangan sekitar satu detik hingga tidak terdeteksi, kemudian peragakan kembali.",
];

export default function GuidePage() {
  return (
    <main className="hero-background animate-fade-in">

      <div className="site-container py-10 sm:py-14">

        {/* PAGE HEADING */}

        <section className="mx-auto max-w-2xl text-center">

          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <BookOpen size={28} />
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            Panduan Penggunaan
          </h1>

          <p className="mt-4 text-sm leading-7 text-muted sm:text-base">
            Pelajari cara menggunakan BISINDO Vision
            untuk mengubah isyarat tangan menjadi teks
            dengan mudah.
          </p>

        </section>

        {/* HOW TO USE */}

        <section className="mt-12">

          <h2 className="text-xl font-bold text-foreground">
            Cara menggunakan
          </h2>

          <p className="mt-2 text-sm text-muted">
            Mulai berkomunikasi dalam tiga langkah sederhana.
          </p>

          <div className="mt-6 grid gap-5 md:grid-cols-3">

            {steps.map((step) => (
              <article
                key={step.number}
                className="panel p-6"
              >

                <div className="flex items-center justify-between">

                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-soft text-primary">
                    <step.icon size={24} />
                  </div>

                  <span className="text-2xl font-bold text-primary/30">
                    {step.number}
                  </span>

                </div>

                <h3 className="mt-6 text-lg font-bold text-foreground">
                  {step.title}
                </h3>

                <p className="mt-3 text-sm leading-7 text-muted">
                  {step.description}
                </p>

              </article>
            ))}

          </div>

        </section>

        {/* CONTROLS */}

        <section className="panel mt-10 p-5 sm:p-7">

          <h2 className="text-xl font-bold text-foreground">
            Fungsi tombol penerjemah
          </h2>

          <p className="mt-2 text-sm text-muted">
            Gunakan tombol berikut untuk mengatur hasil teks.
          </p>

          <div className="mt-5 divide-y divide-border">

            {controls.map((control) => (
              <div
                key={control.title}
                className="flex items-center gap-4 py-4"
              >

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-background text-primary">
                  <control.icon size={20} />
                </div>

                <div>

                  <h3 className="text-sm font-semibold text-foreground">
                    {control.title}
                  </h3>

                  <p className="mt-1 text-sm text-muted">
                    {control.description}
                  </p>

                </div>

              </div>
            ))}

          </div>

        </section>

        {/* RECOGNITION TIPS */}

        <section className="panel mt-6 p-5 sm:p-7">

          <div className="flex items-center gap-3">

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <Lightbulb size={22} />
            </div>

            <h2 className="text-xl font-bold text-foreground">
              Tips agar isyarat mudah dikenali
            </h2>

          </div>

          <div className="mt-6 space-y-4">

            {tips.map((tip) => (
              <div
                key={tip}
                className="flex items-start gap-3"
              >

                <CheckCircle2
                  size={19}
                  className="mt-1 shrink-0 text-primary"
                />

                <p className="text-sm leading-7 text-muted">
                  {tip}
                </p>

              </div>
            ))}

          </div>

        </section>

        {/* CALL TO ACTION */}

        <section className="mt-10 rounded-2xl border border-primary/15 bg-primary-soft p-7 text-center sm:p-10">

          <h2 className="text-2xl font-bold text-foreground">
            Siap untuk mulai?
          </h2>

          <p className="mt-3 text-sm text-muted">
            Aktifkan kamera dan mulai peragakan bahasa
            isyaratmu.
          </p>

          <Link
            href="/"
            className="btn-primary mt-6"
          >
            Mulai Menerjemahkan
            <ArrowRight size={18} />
          </Link>

        </section>

      </div>

    </main>
  );
}
