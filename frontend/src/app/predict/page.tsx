
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Camera,
  CameraOff,
  VideoOff,
  ScanLine,
  Hand,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
  Copy,
  Delete,
  Trash2,
  Space,
  Info,
  Type,
} from "lucide-react";

import { APP_CONFIG } from "../../lib/config";

/* ========================================
   TYPES
======================================== */

type Landmark = {
  x: number;
  y: number;
  z: number;
};

type HandData = {
  handedness: string;
  landmarks: Landmark[];
};

type PredictionResponse = {
  detected: boolean;
  num_hands: number;
  hands: HandData[];
  prediction: string | null;
  candidate?: string;
  confidence: number;
  accepted: boolean;
  message: string;
  probabilities?: Record<string, number>;
};

type StablePrediction = {
  label: string;
  confidence: number;
  timestamp: number;
};

type PredictionStatus =
  | "idle"
  | "no-hand"
  | "analyzing"
  | "stable"
  | "holding";

/* ========================================
   CONFIGURATION
======================================== */

const CONFIDENCE_THRESHOLD = 0.70;
const CONFIDENCE_MARGIN = 0.15;

const BUFFER_SIZE = 5;
const MIN_VOTES = 3;

const GRACE_PERIOD = 800;
const FRAME_INTERVAL = 150;
const REQUEST_TIMEOUT = 8000;
const RELEASE_DURATION = 500;

const CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

/* ========================================
   MAIN COMPONENT
======================================== */

export default function PredictPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const streamRef = useRef<MediaStream | null>(null);

  const runningRef = useRef(false);
  const startingRef = useRef(false);
  const generationRef = useRef(0);

  const requestRef =
    useRef<AbortController | null>(null);

  const timerRef =
    useRef<ReturnType<typeof setTimeout> | null>(null);

  const graceTimerRef =
    useRef<ReturnType<typeof setTimeout> | null>(null);

  const copyTimerRef =
    useRef<ReturnType<typeof setTimeout> | null>(null);

  /* TEMPORAL SMOOTHING REFS */

  const bufferRef = useRef<(string | null)[]>([]);

  const stableRef =
    useRef<StablePrediction | null>(null);

  /* TEXT GENERATION REFS */

  const lastTypedLetterRef =
    useRef<string | null>(null);

  const releaseStartedRef =
    useRef<number | null>(null);

  /* ========================================
     STATES
  ======================================== */

  const [cameraActive, setCameraActive] =
    useState(false);

  const [starting, setStarting] =
    useState(false);

  const [numHands, setNumHands] =
    useState(0);

  const [error, setError] =
    useState("");

  const [showLandmarks, setShowLandmarks] =
    useState(false);

  const [stablePrediction, setStablePrediction] =
    useState<StablePrediction | null>(null);

  const [status, setStatus] =
    useState<PredictionStatus>("idle");

  const [translatedText, setTranslatedText] =
    useState("");

  const [copyFeedback, setCopyFeedback] =
    useState("");

  /* ========================================
     RESET SMOOTHING
  ======================================== */

  const resetSmoothing = useCallback(() => {
    if (graceTimerRef.current) {
      clearTimeout(graceTimerRef.current);
      graceTimerRef.current = null;
    }

    bufferRef.current = [];
    stableRef.current = null;

    setStablePrediction(null);
    setStatus("idle");
  }, []);

  /* ========================================
     AUTOMATIC LETTER TO TEXT
  ======================================== */

  const appendLetter = useCallback(
    (letter: string) => {
      if (lastTypedLetterRef.current === letter) {
        return;
      }

      lastTypedLetterRef.current = letter;

      setTranslatedText(
        (previous) => previous + letter
      );
    },
    []
  );

  /* ========================================
     TEMPORAL SMOOTHING
  ======================================== */

  const stabilizePrediction = useCallback(
    (data: PredictionResponse) => {
      const now = performance.now();

      if (graceTimerRef.current) {
        clearTimeout(graceTimerRef.current);
        graceTimerRef.current = null;
      }

      // Tidak ada tangan yang terdeteksi.

      if (!data.detected || data.num_hands === 0) {
        if (releaseStartedRef.current === null) {
          releaseStartedRef.current = now;
        }

        // Izinkan pengulangan huruf yang sama
        // setelah tangan dilepaskan.

        if (
          now - releaseStartedRef.current >=
          RELEASE_DURATION
        ) {
          lastTypedLetterRef.current = null;
        }

        resetSmoothing();
        setStatus("no-hand");

        return;
      }

      releaseStartedRef.current = null;

      // Urutkan probabilitas hasil prediksi.

      const ranked = Object.entries(
        data.probabilities ?? {}
      ).sort((a, b) => b[1] - a[1]);

      const first = ranked[0];
      const second = ranked[1];

      const currentMargin = first
        ? first[1] - (second?.[1] ?? 0)
        : 0;

      const candidate =
        data.prediction ??
        data.candidate ??
        null;

      // Validasi hasil prediksi.

      const valid =
        data.accepted &&
        candidate !== null &&
        data.confidence >= CONFIDENCE_THRESHOLD &&
        currentMargin >= CONFIDENCE_MARGIN;

      bufferRef.current.push(
        valid ? candidate : null
      );

      if (bufferRef.current.length > BUFFER_SIZE) {
        bufferRef.current.shift();
      }

      // Voting antar-frame.

      const votes: Record<string, number> = {};

      bufferRef.current.forEach((label) => {
        if (label !== null) {
          votes[label] = (votes[label] ?? 0) + 1;
        }
      });

      const rankedVotes = Object.entries(votes)
        .sort((a, b) => b[1] - a[1]);

      const winner = rankedVotes[0];

      const winnerLabel = winner?.[0] ?? null;
      const winnerVotes = winner?.[1] ?? 0;

      // Konfirmasi huruf yang stabil.

      if (
        valid &&
        winnerLabel !== null &&
        winnerLabel === candidate &&
        winnerVotes >= MIN_VOTES
      ) {
        const nextStable: StablePrediction = {
          label: winnerLabel,
          confidence: data.confidence,
          timestamp: now,
        };

        stableRef.current = nextStable;

        setStablePrediction(nextStable);
        setStatus("stable");

        appendLetter(nextStable.label);

        graceTimerRef.current = setTimeout(() => {
          stableRef.current = null;

          setStablePrediction(null);
          setStatus("analyzing");

          graceTimerRef.current = null;
        }, GRACE_PERIOD);

        return;
      }

      // Pertahankan prediksi sebelumnya
      // untuk sementara.

      const previous = stableRef.current;

      if (previous) {
        const elapsed = now - previous.timestamp;
        const remaining = GRACE_PERIOD - elapsed;

        if (remaining > 0) {
          setStablePrediction(previous);
          setStatus("holding");

          graceTimerRef.current = setTimeout(() => {
            stableRef.current = null;

            setStablePrediction(null);
            setStatus("analyzing");

            graceTimerRef.current = null;
          }, remaining);

          return;
        }
      }

      stableRef.current = null;

      setStablePrediction(null);
      setStatus("analyzing");
    },
    [resetSmoothing, appendLetter]
  );

  /* ========================================
     LANDMARK VISUALIZATION
  ======================================== */

  const drawLandmarks = useCallback(
    (hands: HandData[]) => {
      const canvas = canvasRef.current;
      const video = videoRef.current;

      if (!canvas || !video) return;

      const ctx = canvas.getContext("2d");

      if (!ctx) return;

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      ctx.clearRect(
        0,
        0,
        canvas.width,
        canvas.height
      );

      hands.forEach((hand) => {
        const points = hand.landmarks;

        ctx.strokeStyle = "#2dd4bf";
        ctx.lineWidth = 2.5;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        CONNECTIONS.forEach(([start, end]) => {
          const p1 = points[start];
          const p2 = points[end];

          if (!p1 || !p2) return;

          ctx.beginPath();

          ctx.moveTo(
            p1.x * canvas.width,
            p1.y * canvas.height
          );

          ctx.lineTo(
            p2.x * canvas.width,
            p2.y * canvas.height
          );

          ctx.stroke();
        });

        points.forEach((point) => {
          const x = point.x * canvas.width;
          const y = point.y * canvas.height;

          ctx.beginPath();
          ctx.arc(x, y, 7, 0, Math.PI * 2);

          ctx.fillStyle = "rgba(20,184,166,0.2)";
          ctx.fill();

          ctx.beginPath();
          ctx.arc(x, y, 3.5, 0, Math.PI * 2);

          ctx.fillStyle = "#5eead4";
          ctx.fill();

          ctx.strokeStyle = "#042f2e";
          ctx.lineWidth = 1;
          ctx.stroke();
        });
      });
    },
    []
  );

  /* ========================================
     REAL-TIME PREDICTION
  ======================================== */

  const predictFrame = useCallback(
    async function processFrame() {
      if (!runningRef.current) return;

      const generation = generationRef.current;

      const isCurrent = () =>
        runningRef.current &&
        generationRef.current === generation;

      const video = videoRef.current;

      if (video && video.readyState >= 2) {
        const tempCanvas =
          document.createElement("canvas");

        tempCanvas.width = 640;
        tempCanvas.height = 480;

        const ctx = tempCanvas.getContext("2d");

        if (ctx) {
          ctx.drawImage(video, 0, 0, 640, 480);

          const blob = await new Promise<Blob | null>(
            (resolve) =>
              tempCanvas.toBlob(
                resolve,
                "image/jpeg",
                0.7
              )
          );

          if (!isCurrent()) return;

          if (blob) {
            const formData = new FormData();

            formData.append(
              "file",
              blob,
              "frame.jpg"
            );

            const controller = new AbortController();

            requestRef.current = controller;

            const timeout = setTimeout(() => {
              controller.abort();
            }, REQUEST_TIMEOUT);

            try {
              const response = await fetch(
                `${APP_CONFIG.apiUrl}/predict`,
                {
                  method: "POST",
                  body: formData,
                  signal: controller.signal,
                }
              );

              if (!response.ok) {
                throw new Error(
                  "Gagal memproses prediksi"
                );
              }

              const data: PredictionResponse =
                await response.json();

              if (!isCurrent()) return;

              setNumHands(data.num_hands);

              drawLandmarks(data.hands ?? []);

              stabilizePrediction(data);

              setError("");

            } catch (err) {
              if (isCurrent()) {
                console.error(err);

                setError(
                  controller.signal.aborted
                    ? "Sistem terlalu lama merespons."
                    : "Tidak dapat terhubung ke sistem pengenalan."
                );

                setNumHands(0);

                drawLandmarks([]);

                resetSmoothing();

                releaseStartedRef.current = null;
              }

            } finally {
              clearTimeout(timeout);

              if (requestRef.current === controller) {
                requestRef.current = null;
              }
            }
          }
        }
      }

      if (isCurrent()) {
        timerRef.current = setTimeout(
          processFrame,
          FRAME_INTERVAL
        );
      }
    },
    [
      drawLandmarks,
      stabilizePrediction,
      resetSmoothing,
    ]
  );

  /* ========================================
     STOP CAMERA
  ======================================== */

  function stopCamera() {
    runningRef.current = false;
    startingRef.current = false;

    generationRef.current += 1;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    requestRef.current?.abort();
    requestRef.current = null;

    streamRef.current
      ?.getTracks()
      .forEach((track) => track.stop());

    streamRef.current = null;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    const canvas = canvasRef.current;

    canvas?.getContext("2d")?.clearRect(
      0,
      0,
      canvas.width,
      canvas.height
    );

    setCameraActive(false);
    setStarting(false);
    setNumHands(0);
    setError("");

    resetSmoothing();

    lastTypedLetterRef.current = null;
    releaseStartedRef.current = null;

    // Hasil teks tetap disimpan ketika
    // kamera dimatikan.
  }

  /* ========================================
     START CAMERA
  ======================================== */

  async function startCamera() {
    if (
      startingRef.current ||
      runningRef.current
    ) {
      return;
    }

    startingRef.current = true;

    const generation = ++generationRef.current;

    try {
      setStarting(true);
      setError("");
      setNumHands(0);

      resetSmoothing();

      lastTypedLetterRef.current = null;
      releaseStartedRef.current = null;

      const stream =
        await navigator.mediaDevices.getUserMedia({
          video: {
            width: 640,
            height: 480,
            facingMode: "user",
          },
          audio: false,
        });

      if (generationRef.current !== generation) {
        stream.getTracks().forEach(
          (track) => track.stop()
        );

        return;
      }

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;

        await videoRef.current.play();
      }

      if (generationRef.current !== generation) {
        return;
      }

      runningRef.current = true;

      setCameraActive(true);

      void predictFrame();

    } catch (err) {
      if (generationRef.current !== generation) {
        return;
      }

      console.error(err);

      streamRef.current
        ?.getTracks()
        .forEach((track) => track.stop());

      streamRef.current = null;

      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }

      setError(
        "Kamera tidak dapat diakses. Periksa izin kamera."
      );

    } finally {
      if (generationRef.current === generation) {
        startingRef.current = false;
        setStarting(false);
      }
    }
  }

  /* ========================================
     TEXT CONTROLS
  ======================================== */

  function addSpace() {
    setTranslatedText((previous) => {
      if (
        previous.length === 0 ||
        previous.endsWith(" ")
      ) {
        return previous;
      }

      return previous + " ";
    });
  }

  function deleteLetter() {
    setTranslatedText(
      (previous) => previous.slice(0, -1)
    );
  }

  function clearText() {
    setTranslatedText("");

    // Gestur yang sedang ditahan tidak
    // langsung tercetak kembali.
  }

  async function copyText() {
    if (!translatedText.trim()) return;

    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
    }

    try {
      await navigator.clipboard.writeText(
        translatedText
      );

      setCopyFeedback("Teks berhasil disalin!");

    } catch {
      setCopyFeedback("Teks gagal disalin.");
    }

    copyTimerRef.current = setTimeout(() => {
      setCopyFeedback("");
      copyTimerRef.current = null;
    }, 2000);
  }

  /* ========================================
     CLEANUP
  ======================================== */

  useEffect(() => {
    return () => {
      runningRef.current = false;
      startingRef.current = false;

      generationRef.current += 1;

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }

      if (graceTimerRef.current) {
        clearTimeout(graceTimerRef.current);
      }

      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }

      requestRef.current?.abort();

      streamRef.current
        ?.getTracks()
        .forEach((track) => track.stop());
    };
  }, []);

  /* ========================================
     STATUS MESSAGE
  ======================================== */

  const statusMessages: Record<
    PredictionStatus,
    string
  > = {
    idle: cameraActive
      ? "Tunjukkan gestur tanganmu."
      : "Aktifkan kamera untuk memulai.",

    "no-hand":
      "Tunjukkan tanganmu di depan kamera.",

    analyzing:
      "Sedang mengenali huruf...",

    stable:
      "Huruf berhasil dikenali!",

    holding:
      "Menunggu gestur berikutnya...",
  };

  /* ========================================
     USER INTERFACE
  ======================================== */

  return (
    <main className="animate-fade-in mx-auto max-w-6xl space-y-6">

      {/* PAGE HEADING */}

      <section className="pb-2 text-center">

        <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-4 py-2 text-xs font-semibold text-primary">

          <Hand size={15} />

          Bahasa Isyarat Indonesia

        </div>

        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">

          Setiap Isyarat,{" "}

          <span className="text-primary">
            Punya Arti.
          </span>

        </h1>

        <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-muted sm:text-base">

          Peragakan huruf BISINDO di depan kamera
          dan ubah isyaratmu menjadi teks secara langsung.

        </p>

      </section>

      {/* ERROR MESSAGE */}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-danger/20 bg-danger/10 p-4 text-sm text-danger"
        >
          <AlertCircle
            size={20}
            className="shrink-0"
          />

          {error}
        </div>
      )}

      {/* ========================================
          MAIN TRANSLATOR WORKSPACE
      ======================================== */}

      <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">

        {/* ========================================
            CAMERA PANEL
        ======================================== */}

        <section className="panel flex min-w-0 flex-col overflow-hidden">

          {/* CAMERA HEADER */}

          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">

            <div className="flex items-center gap-3">

              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">

                <Camera size={21} />

              </div>

              <div>

                <h2 className="font-semibold">
                  Bahasa Isyarat
                </h2>

                <p className="mt-1 text-xs text-muted">
                  Input melalui kamera
                </p>

              </div>

            </div>

            <div
              className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${
                cameraActive
                  ? "border-success/20 bg-success/10 text-success"
                  : "border-border bg-surface-secondary text-muted"
              }`}
            >

              <span
                className={`h-2 w-2 rounded-full ${
                  cameraActive
                    ? "animate-pulse bg-success"
                    : "bg-muted"
                }`}
              />

              {cameraActive ? "Aktif" : "Nonaktif"}

            </div>

          </div>

          {/* CAMERA CONTENT */}

          <div className="flex flex-1 flex-col p-3 sm:p-5">

            {/* CAMERA VIEWPORT */}

            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-border bg-black">

              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="absolute inset-0 h-full w-full object-contain"
              />

              <canvas
                ref={canvasRef}
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 h-full w-full object-contain ${
                  showLandmarks
                    ? "opacity-100"
                    : "opacity-0"
                }`}
              />

              {/* CAMERA INACTIVE */}

              {!cameraActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-surface-secondary p-5 text-center">

                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-border bg-surface shadow-sm sm:h-20 sm:w-20">

                    {starting ? (
                      <LoaderCircle
                        size={32}
                        className="animate-spin text-primary"
                      />
                    ) : (
                      <CameraOff
                        size={32}
                        className="text-muted"
                      />
                    )}

                  </div>

                  <h3 className="text-base font-semibold sm:text-lg">

                    {starting
                      ? "Mengaktifkan kamera..."
                      : "Kamera belum aktif"}

                  </h3>

                  <p className="max-w-xs text-xs leading-6 text-muted sm:text-sm">

                    {starting
                      ? "Mohon izinkan akses kamera."
                      : "Aktifkan kamera untuk mulai menerjemahkan isyaratmu."}

                  </p>

                </div>
              )}

              {/* ACTIVE CAMERA OVERLAY */}

              {cameraActive && (
                <div className="pointer-events-none absolute inset-0">

                  {/* CORNER GUIDES */}

                  <div className="absolute left-[12%] top-[12%] h-8 w-8 rounded-tl-lg border-l-2 border-t-2 border-teal-400/70" />

                  <div className="absolute right-[12%] top-[12%] h-8 w-8 rounded-tr-lg border-r-2 border-t-2 border-teal-400/70" />

                  <div className="absolute bottom-[12%] left-[12%] h-8 w-8 rounded-bl-lg border-b-2 border-l-2 border-teal-400/70" />

                  <div className="absolute bottom-[12%] right-[12%] h-8 w-8 rounded-br-lg border-b-2 border-r-2 border-teal-400/70" />

                  {/* LIVE STATUS */}

                  <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-black/65 px-3 py-2 text-xs font-medium text-white backdrop-blur-sm">

                    <span className="h-2 w-2 animate-pulse rounded-full bg-green-400" />

                    LIVE

                  </div>

                  {/* HAND STATUS */}

                  <div className="absolute bottom-3 left-3 rounded-lg bg-black/65 px-3 py-2 text-xs text-white backdrop-blur-sm">

                    {error
                      ? "Sistem tidak terhubung"
                      : numHands > 0
                        ? "Tangan terdeteksi"
                        : "Tunjukkan tanganmu"}

                  </div>

                </div>
              )}

            </div>

            {/* CAMERA ACTIONS */}

            <div className="mt-auto pt-4">

              <div className="flex flex-wrap items-center gap-3">

                {!cameraActive ? (
                  <button
                    type="button"
                    onClick={startCamera}
                    disabled={starting}
                    className="btn-primary flex-1 justify-center"
                  >

                    {starting ? (
                      <LoaderCircle
                        size={18}
                        className="animate-spin"
                      />
                    ) : (
                      <Camera size={18} />
                    )}

                    {starting
                      ? "Mengaktifkan..."
                      : "Aktifkan Kamera"}

                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-danger/20 bg-danger/10 px-4 py-3 text-sm font-semibold text-danger transition-colors hover:bg-danger/20"
                  >

                    <VideoOff size={18} />

                    Matikan Kamera

                  </button>
                )}

                <button
                  type="button"
                  aria-pressed={showLandmarks}
                  onClick={() =>
                    setShowLandmarks(
                      (previous) => !previous
                    )
                  }
                  className="btn-secondary flex-1 justify-center"
                >

                  <ScanLine size={18} />

                  {showLandmarks
                    ? "Sembunyikan Garis"
                    : "Tampilkan Garis"}

                </button>

              </div>

            </div>

          </div>

        </section>

        {/* ========================================
            RIGHT COLUMN
        ======================================== */}

        <div className="flex min-w-0 flex-col gap-5">

          {/* DETECTED LETTER */}

          <section className="panel p-4 sm:p-5">

            <h2 className="text-sm font-semibold">
              Huruf Terdeteksi
            </h2>

            <div className="mt-3 flex min-h-[112px] items-center gap-4 rounded-xl border border-border bg-surface-secondary p-4">

              {/* LETTER DISPLAY */}

              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-primary/10 bg-primary/5">

                <span
                  className={`font-mono text-5xl font-bold leading-none ${
                    status === "holding"
                      ? "text-muted"
                      : stablePrediction
                        ? "text-primary"
                        : "text-muted/40"
                  }`}
                >

                  {stablePrediction?.label ?? "—"}

                </span>

              </div>

              {/* RECOGNITION STATUS */}

              <div className="min-w-0 flex-1">

                <div className="flex items-start gap-2">

                  {!error && status === "stable" ? (
                    <CheckCircle2
                      size={18}
                      className="mt-0.5 shrink-0 text-success"
                    />
                  ) : !error && status === "analyzing" ? (
                    <LoaderCircle
                      size={18}
                      className="mt-0.5 shrink-0 animate-spin text-primary"
                    />
                  ) : (
                    <Hand
                      size={18}
                      className="mt-0.5 shrink-0 text-muted"
                    />
                  )}

                  <span
                    role="status"
                    className={`text-sm font-medium leading-6 ${
                      error
                        ? "text-danger"
                        : status === "stable"
                          ? "text-success"
                          : "text-muted"
                    }`}
                  >

                    {error
                      ? "Pengenalan terganggu."
                      : statusMessages[status]}

                  </span>

                </div>

                <p className="mt-2 text-xs leading-5 text-muted">

                  Huruf yang dikenali akan otomatis
                  ditambahkan ke hasil teks.

                </p>

              </div>

            </div>

          </section>

          {/* ========================================
              TRANSLATED TEXT
          ======================================== */}

          <section className="panel flex min-w-0 flex-1 flex-col p-4 sm:p-5">

            {/* RESULT HEADER */}

            <div className="flex items-center gap-3">

              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">

                <Type size={21} />

              </div>

              <div>

                <h2 className="font-semibold">
                  Hasil Teks
                </h2>

                <p className="mt-1 text-xs text-muted">
                  Hasil penerjemahan isyaratmu
                </p>

              </div>

            </div>

            {/* TEXT AREA */}

            <textarea
              aria-label="Hasil teks bahasa isyarat"
              value={translatedText}
              onChange={(event) =>
                setTranslatedText(event.target.value)
              }
              placeholder="Teks akan muncul di sini..."
              spellCheck={false}
              className="mt-4 min-h-[180px] w-full flex-1 resize-none rounded-xl border border-border bg-background p-4 outline-none transition-colors placeholder:text-base placeholder:font-normal placeholder:text-muted focus:border-primary"
              style={{
                fontSize: "28px",
                fontWeight: 600,
                lineHeight: 1.65,
              }}
            />

            {/* TEXT ACTIONS */}

            <div className="mt-4 grid grid-cols-2 gap-2.5">

              <button
                type="button"
                onClick={addSpace}
                disabled={
                  !translatedText ||
                  translatedText.endsWith(" ")
                }
                className="btn-secondary justify-center disabled:cursor-not-allowed disabled:opacity-40"
              >

                <Space size={17} />

                Spasi

              </button>

              <button
                type="button"
                onClick={deleteLetter}
                disabled={!translatedText}
                className="btn-secondary justify-center disabled:cursor-not-allowed disabled:opacity-40"
              >

                <Delete size={17} />

                Hapus Huruf

              </button>

              <button
                type="button"
                onClick={copyText}
                disabled={!translatedText.trim()}
                className="btn-primary justify-center disabled:cursor-not-allowed disabled:opacity-40"
              >

                <Copy size={17} />

                Salin Teks

              </button>

              <button
                type="button"
                onClick={clearText}
                disabled={!translatedText}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-danger/20 bg-danger/10 px-3 py-3 text-sm font-semibold text-danger transition-colors hover:bg-danger/20 disabled:cursor-not-allowed disabled:opacity-40"
              >

                <Trash2 size={17} />

                Hapus Semua

              </button>

            </div>

            {/* COPY FEEDBACK */}

            {copyFeedback && (
              <p
                role="status"
                className={`mt-3 text-center text-xs font-medium ${
                  copyFeedback === "Teks berhasil disalin!"
                    ? "text-success"
                    : "text-danger"
                }`}
              >

                {copyFeedback}

              </p>
            )}

          </section>

        </div>

      </div>

    </main>
  );
}
