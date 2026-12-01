
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Activity,
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  Cpu,
  Hand,
  Info,
  LoaderCircle,
  ScanLine,
  Video,
  VideoOff,
  Crosshair,
  Layers,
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

type Hand = {
  handedness: string;
  landmarks: Landmark[];
};

type DetectionResponse = {
  detected: boolean;
  num_hands: number;
  hands: Hand[];
};

/* ========================================
   CONFIGURATION
======================================== */

const FRAME_INTERVAL = 150;
const REQUEST_TIMEOUT = 8000;
const MAX_HANDS = 2;
const LANDMARKS_PER_HAND = 21;

const CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const LANDMARK_NAMES = [
  "Wrist",
  "Thumb CMC",
  "Thumb MCP",
  "Thumb IP",
  "Thumb Tip",
  "Index MCP",
  "Index PIP",
  "Index DIP",
  "Index Tip",
  "Middle MCP",
  "Middle PIP",
  "Middle DIP",
  "Middle Tip",
  "Ring MCP",
  "Ring PIP",
  "Ring DIP",
  "Ring Tip",
  "Pinky MCP",
  "Pinky PIP",
  "Pinky DIP",
  "Pinky Tip",
];

/* ========================================
   MAIN COMPONENT
======================================== */

export default function DetectPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const runningRef = useRef(false);
  const generationRef = useRef(0);

  const requestRef =
    useRef<AbortController | null>(null);

  const timerRef =
    useRef<ReturnType<typeof setTimeout> | null>(null);

  const [cameraActive, setCameraActive] =
    useState(false);

  const [starting, setStarting] = useState(false);
  const [numHands, setNumHands] = useState(0);
  const [hands, setHands] = useState<Hand[]>([]);
  const [error, setError] = useState("");

  const [showLandmarks, setShowLandmarks] =
    useState(true);

  const [showLabels, setShowLabels] =
    useState(true);

  const [processedFrames, setProcessedFrames] =
    useState(0);

  const [detectedFrames, setDetectedFrames] =
    useState(0);

  const [responseTime, setResponseTime] =
    useState(0);

  const [selectedHand, setSelectedHand] =
    useState<"Left" | "Right">("Right");

  /* ========================================
     LANDMARK VISUALIZATION
  ======================================== */

  const drawLandmarks = useCallback(
    (detectedHands: Hand[]) => {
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

      detectedHands.forEach((hand) => {
        const points = hand.landmarks;

        const isLeft =
          hand.handedness === "Left";

        const lineColor = isLeft
          ? "#60a5fa"
          : "#2dd4bf";

        const pointColor = isLeft
          ? "#93c5fd"
          : "#5eead4";

        ctx.strokeStyle = lineColor;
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

          ctx.fillStyle = isLeft
            ? "rgba(96,165,250,0.2)"
            : "rgba(20,184,166,0.2)";

          ctx.fill();

          ctx.beginPath();
          ctx.arc(x, y, 3.5, 0, Math.PI * 2);

          ctx.fillStyle = pointColor;
          ctx.fill();

          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 1;
          ctx.stroke();
        });
      });
    },
    []
  );

  /* ========================================
     REAL-TIME DETECTION
  ======================================== */

  const detectFrame = useCallback(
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

          const blob =
            await new Promise<Blob | null>((resolve) =>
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

            const controller =
              new AbortController();

            requestRef.current = controller;

            const startedAt = performance.now();

            const timeout = setTimeout(() => {
              controller.abort();
            }, REQUEST_TIMEOUT);

            try {
              const response = await fetch(
                `${APP_CONFIG.apiUrl}/detect`,
                {
                  method: "POST",
                  body: formData,
                  signal: controller.signal,
                }
              );

              if (!response.ok) {
                throw new Error(
                  "Gagal memproses frame"
                );
              }

              const data: DetectionResponse =
                await response.json();

              if (!isCurrent()) return;

              const detectedHands =
                data.hands ?? [];

              setNumHands(data.num_hands);
              setHands(detectedHands);

              drawLandmarks(detectedHands);

              setProcessedFrames(
                (previous) => previous + 1
              );

              if (
                data.detected &&
                data.num_hands > 0
              ) {
                setDetectedFrames(
                  (previous) => previous + 1
                );
              }

              setResponseTime(
                performance.now() - startedAt
              );

              setError("");

            } catch (err) {
              if (isCurrent()) {
                console.error(err);

                setError(
                  controller.signal.aborted
                    ? "Backend tidak merespons tepat waktu."
                    : "Gagal menghubungi backend deteksi."
                );

                setNumHands(0);
                setHands([]);
                setResponseTime(0);

                drawLandmarks([]);
              }

            } finally {
              clearTimeout(timeout);

              if (
                requestRef.current === controller
              ) {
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
    [drawLandmarks]
  );

  /* ========================================
     STOP CAMERA
  ======================================== */

  function stopCamera() {
    runningRef.current = false;
    generationRef.current += 1;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    requestRef.current?.abort();
    requestRef.current = null;

    streamRef.current?.getTracks().forEach(
      (track) => track.stop()
    );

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
    setHands([]);
    setResponseTime(0);
    setError("");
  }

  /* ========================================
     START CAMERA
  ======================================== */

  async function startCamera() {
    if (starting || runningRef.current) return;

    const generation = ++generationRef.current;

    try {
      setStarting(true);
      setError("");
      setNumHands(0);
      setHands([]);
      setProcessedFrames(0);
      setDetectedFrames(0);
      setResponseTime(0);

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

      void detectFrame();

    } catch (err) {
      if (generationRef.current !== generation) {
        return;
      }

      console.error(err);

      streamRef.current?.getTracks().forEach(
        (track) => track.stop()
      );

      streamRef.current = null;

      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }

      setError(
        "Kamera tidak dapat diakses. Periksa izin kamera."
      );

    } finally {
      if (generationRef.current === generation) {
        setStarting(false);
      }
    }
  }

  /* ========================================
     CLEANUP
  ======================================== */

  useEffect(() => {
    return () => {
      runningRef.current = false;
      generationRef.current += 1;

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }

      requestRef.current?.abort();

      streamRef.current?.getTracks().forEach(
        (track) => track.stop()
      );
    };
  }, []);

  /* ========================================
     DERIVED VALUES
  ======================================== */

  const leftHand = hands.find(
    (hand) => hand.handedness === "Left"
  );

  const rightHand = hands.find(
    (hand) => hand.handedness === "Right"
  );

  const inspectedHand =
    selectedHand === "Left"
      ? leftHand
      : rightHand;

  const totalLandmarks = hands.reduce(
    (total, hand) =>
      total + hand.landmarks.length,
    0
  );

  const detectionRate =
    processedFrames > 0
      ? (detectedFrames / processedFrames) * 100
      : 0;

  const trackingActive =
    cameraActive && numHands > 0;

  /* ========================================
     USER INTERFACE
  ======================================== */

  return (
    <main className="animate-fade-in space-y-6">

      {/* PAGE HEADING */}

      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">

        <div>

          <div className="flex items-center gap-2 text-sm text-primary">

            <ScanLine size={16} />

            Computer Vision Workspace

          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            Hand Detection
          </h1>

          <p className="mt-2 text-sm text-muted">
            Deteksi dan visualisasi landmark tangan
            secara real-time menggunakan MediaPipe.
          </p>

        </div>

        <div className="flex w-fit items-center gap-2 rounded-lg border border-primary/20 bg-primary/10 px-3 py-2 text-xs font-medium text-primary">

          <Cpu size={16} />

          MediaPipe Hand Landmarker

        </div>

      </section>

      {/* ERROR MESSAGE */}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-danger/20 bg-danger/10 p-4 text-sm text-danger"
        >

          <AlertCircle
            size={19}
            className="shrink-0"
          />

          {error}

        </div>
      )}

      {/* STATISTICS */}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">

        {[
          {
            label: "Detected Hands",
            value: `${numHands}/${MAX_HANDS}`,
            description: "Current frame",
            icon: Hand,
          },
          {
            label: "Active Landmarks",
            value: totalLandmarks,
            description: "Maximum 42 points",
            icon: Crosshair,
          },
          {
            label: "Processed Frames",
            value: processedFrames,
            description: "Successful responses",
            icon: Layers,
          },
          {
            label: "Response Time",
            value: cameraActive && responseTime > 0
              ? `${responseTime.toFixed(0)} ms`
              : "—",
            description: "Latest API request",
            icon: Activity,
          },
        ].map((item) => {
          const Icon = item.icon;

          return (
            <section
              key={item.label}
              className="panel min-w-0 p-4 sm:p-5"
            >

              <div className="flex items-center justify-between gap-2">

                <p className="text-xs text-muted sm:text-sm">
                  {item.label}
                </p>

                <Icon
                  size={18}
                  className="shrink-0 text-primary"
                />

              </div>

              <p className="mt-4 font-mono text-2xl font-bold sm:text-3xl">
                {item.value}
              </p>

              <p className="mt-2 text-xs text-muted">
                {item.description}
              </p>

            </section>
          );
        })}

      </div>

      {/* MAIN DASHBOARD GRID */}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">

        {/* LEFT COLUMN */}

        <div className="min-w-0 space-y-6">

          {/* LIVE CAMERA */}

          <section className="panel overflow-hidden">

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 sm:p-5">

              <div className="flex items-center gap-3">

                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">

                  <Video size={20} />

                </div>

                <div>

                  <h2 className="font-semibold">
                    Live Hand Tracking
                  </h2>

                  <p className="text-xs text-muted">
                    Real-time landmark visualization
                  </p>

                </div>

              </div>

              <div
                className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  cameraActive
                    ? "border-success/20 bg-success/10 text-success"
                    : "border-border bg-surface-secondary text-muted"
                }`}
              >

                <span
                  className={`h-2 w-2 rounded-full ${
                    cameraActive
                      ? "animate-pulse-glow bg-success"
                      : "bg-muted"
                  }`}
                />

                {cameraActive ? "LIVE" : "OFFLINE"}

              </div>

            </div>

            <div className="p-3 sm:p-5">

              {/* CAMERA VIEWPORT */}

              <div className="grid-background relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-border bg-black">

                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="absolute inset-0 h-full w-full object-contain"
                />

                <canvas
                  ref={canvasRef}
                  className={`pointer-events-none absolute inset-0 h-full w-full object-contain ${
                    showLandmarks
                      ? "opacity-100"
                      : "opacity-0"
                  }`}
                />

                {/* CAMERA PLACEHOLDER */}

                {!cameraActive && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/90 p-6 text-center">

                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-border bg-surface text-muted">

                      {starting ? (
                        <LoaderCircle
                          size={32}
                          className="animate-spin text-primary"
                        />
                      ) : (
                        <CameraOff size={32} />
                      )}

                    </div>

                    <div>

                      <h3 className="text-lg font-semibold">

                        {starting
                          ? "Starting Camera"
                          : "Camera Inactive"}

                      </h3>

                      <p className="mt-2 max-w-xs text-sm leading-6 text-muted">

                        {starting
                          ? "Menunggu akses kamera..."
                          : "Aktifkan kamera untuk memulai deteksi landmark tangan."}

                      </p>

                    </div>

                  </div>
                )}

                {/* SCANNING OVERLAY */}

                {cameraActive && (
                  <div className="pointer-events-none absolute inset-0">

                    <div className="absolute left-[15%] top-[12%] h-9 w-9 rounded-tl-lg border-l-2 border-t-2 border-primary/70" />

                    <div className="absolute right-[15%] top-[12%] h-9 w-9 rounded-tr-lg border-r-2 border-t-2 border-primary/70" />

                    <div className="absolute bottom-[12%] left-[15%] h-9 w-9 rounded-bl-lg border-b-2 border-l-2 border-primary/70" />

                    <div className="absolute bottom-[12%] right-[15%] h-9 w-9 rounded-br-lg border-b-2 border-r-2 border-primary/70" />

                    <div className="absolute left-3 top-3 flex items-center gap-2 rounded-lg bg-black/70 px-3 py-2 text-xs text-white backdrop-blur-md">

                      <span className="h-2 w-2 animate-pulse-glow rounded-full bg-success" />

                      LIVE

                    </div>

                    {showLabels && (
                      <div className="absolute right-3 top-3 flex flex-col items-end gap-2">

                        {leftHand && (
                          <span className="rounded-lg border border-blue-400/30 bg-black/70 px-3 py-1.5 text-xs font-medium text-blue-300">

                            LEFT HAND

                          </span>
                        )}

                        {rightHand && (
                          <span className="rounded-lg border border-teal-400/30 bg-black/70 px-3 py-1.5 text-xs font-medium text-teal-300">

                            RIGHT HAND

                          </span>
                        )}

                      </div>
                    )}

                    <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-lg bg-black/70 px-3 py-2 text-[10px] text-white backdrop-blur-md">

                      <ScanLine
                        size={14}
                        className="text-primary"
                      />

                      {trackingActive
                        ? "HAND TRACKING ACTIVE"
                        : "WAITING FOR HAND"}

                    </div>

                  </div>
                )}

              </div>

              {/* CAMERA CONTROLS */}

              <div className="mt-4 flex flex-wrap items-center gap-2">

                {!cameraActive ? (
                  <button
                    type="button"
                    onClick={startCamera}
                    disabled={starting}
                    className="btn-primary"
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
                      ? "Starting..."
                      : "Start Camera"}

                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="inline-flex items-center gap-2 rounded-xl border border-danger/20 bg-danger/10 px-4 py-3 text-sm font-semibold text-danger transition-colors hover:bg-danger/20"
                  >

                    <VideoOff size={18} />

                    Stop Camera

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
                  className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
                    showLandmarks
                      ? "border-primary/20 bg-primary/10 text-primary"
                      : "border-border bg-surface-secondary text-muted"
                  }`}
                >

                  <ScanLine size={17} />

                  Landmarks {showLandmarks ? "On" : "Off"}

                </button>

                <button
                  type="button"
                  aria-pressed={showLabels}
                  onClick={() =>
                    setShowLabels(
                      (previous) => !previous
                    )
                  }
                  className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
                    showLabels
                      ? "border-primary/20 bg-primary/10 text-primary"
                      : "border-border bg-surface-secondary text-muted"
                  }`}
                >

                  <Hand size={17} />

                  Labels {showLabels ? "On" : "Off"}

                </button>

              </div>

              {/* LANDMARK LEGEND */}

              <div className="mt-4 flex flex-wrap items-center gap-5 border-t border-border pt-4 text-xs text-muted">

                <div className="flex items-center gap-2">

                  <span className="h-2.5 w-2.5 rounded-full bg-blue-400" />

                  Left Hand

                </div>

                <div className="flex items-center gap-2">

                  <span className="h-2.5 w-2.5 rounded-full bg-teal-400" />

                  Right Hand

                </div>

                <span>
                  21 landmarks per hand
                </span>

              </div>

            </div>

          </section>

          {/* LANDMARK INSPECTOR */}

          <section className="panel overflow-hidden">

            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border p-5">

              <div className="flex items-center gap-3">

                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">

                  <Crosshair size={20} />

                </div>

                <div>

                  <h2 className="font-semibold">
                    Landmark Inspector
                  </h2>

                  <p className="text-xs text-muted">
                    Real-time X, Y, Z coordinates
                  </p>

                </div>

              </div>

              {/* HAND SELECTOR */}

              <div className="flex gap-1 rounded-lg border border-border bg-surface-secondary p-1">

                {(["Left", "Right"] as const).map(
                  (side) => (
                    <button
                      key={side}
                      type="button"
                      aria-pressed={selectedHand === side}
                      onClick={() =>
                        setSelectedHand(side)
                      }
                      className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                        selectedHand === side
                          ? "bg-primary/15 text-primary"
                          : "text-muted hover:text-foreground"
                      }`}
                    >

                      {side} Hand

                    </button>
                  )
                )}

              </div>

            </div>

            {inspectedHand ? (
              <div className="max-h-96 overflow-auto">

                <table className="w-full min-w-[420px] text-left text-sm">

                  <thead className="sticky top-0 z-10 bg-surface-secondary text-xs text-muted">

                    <tr>

                      <th className="px-4 py-3">
                        ID
                      </th>

                      <th className="px-4 py-3">
                        Landmark
                      </th>

                      <th className="px-4 py-3 text-right">
                        X
                      </th>

                      <th className="px-4 py-3 text-right">
                        Y
                      </th>

                      <th className="px-4 py-3 text-right">
                        Z
                      </th>

                    </tr>

                  </thead>

                  <tbody className="divide-y divide-border">

                    {inspectedHand.landmarks.map(
                      (point, index) => (
                        <tr
                          key={index}
                          className="transition-colors hover:bg-primary/5"
                        >

                          <td className="px-4 py-3 font-mono text-xs text-primary">

                            {String(index).padStart(2, "0")}

                          </td>

                          <td className="whitespace-nowrap px-4 py-3 text-xs">

                            {LANDMARK_NAMES[index] ??
                              `Landmark ${index}`}

                          </td>

                          <td className="px-4 py-3 text-right font-mono text-xs text-muted">

                            {point.x.toFixed(4)}

                          </td>

                          <td className="px-4 py-3 text-right font-mono text-xs text-muted">

                            {point.y.toFixed(4)}

                          </td>

                          <td className="px-4 py-3 text-right font-mono text-xs text-muted">

                            {point.z.toFixed(4)}

                          </td>

                        </tr>
                      )
                    )}

                  </tbody>

                </table>

              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">

                <Crosshair
                  size={32}
                  className="text-muted"
                />

                <p className="text-sm font-medium">

                  {selectedHand} hand not detected

                </p>

                <p className="max-w-xs text-xs leading-5 text-muted">

                  {cameraActive
                    ? "Posisikan tangan yang dipilih di depan kamera untuk melihat koordinat landmark."
                    : "Aktifkan kamera untuk menampilkan koordinat landmark secara real-time."}

                </p>

              </div>
            )}

            <div className="border-t border-border p-4 text-xs leading-5 text-muted">

              Koordinat merupakan output landmark MediaPipe
              sebelum proses feature engineering Random Forest.

            </div>

          </section>

        </div>

        {/* RIGHT COLUMN */}

        <div className="min-w-0 space-y-6">

          {/* DETECTION STATUS */}

          <section className="panel p-5">

            <div className="flex items-center gap-3">

              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">

                <Activity size={20} />

              </div>

              <div>

                <h2 className="font-semibold">
                  Detection Status
                </h2>

                <p className="text-xs text-muted">
                  Current tracking state
                </p>

              </div>

            </div>

            <div className="grid-background mt-5 rounded-xl border border-border bg-surface-secondary p-6 text-center">

              <Hand
                size={42}
                className={`mx-auto ${
                  trackingActive
                    ? "text-primary"
                    : "text-muted"
                }`}
              />

              <div className="mt-4 flex items-baseline justify-center gap-2">

                <span className="font-mono text-6xl font-bold text-primary">

                  {numHands}

                </span>

                <span className="font-mono text-2xl text-muted">

                  / {MAX_HANDS}

                </span>

              </div>

              <p className="mt-2 text-sm text-muted">

                Hands Detected

              </p>

              <div
                className={`mt-4 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${
                  trackingActive
                    ? "border-success/20 bg-success/10 text-success"
                    : "border-border bg-surface text-muted"
                }`}
              >

                {trackingActive ? (
                  <CheckCircle2 size={14} />
                ) : (
                  <Activity size={14} />
                )}

                {trackingActive
                  ? "Tracking Active"
                  : cameraActive
                    ? "Waiting for Hand"
                    : "Standby"}

              </div>

            </div>

          </section>

          {/* HAND CLASSIFICATION */}

          <section className="panel p-5">

            <h2 className="font-semibold">
              Hand Classification
            </h2>

            <p className="mt-1 text-xs text-muted">
              Handedness classification from MediaPipe
            </p>

            <div className="mt-5 space-y-3">

              {[
                {
                  label: "Left Hand",
                  hand: leftHand,
                  color: "text-blue-400",
                  background: "bg-blue-400/10",
                },
                {
                  label: "Right Hand",
                  hand: rightHand,
                  color: "text-teal-400",
                  background: "bg-teal-400/10",
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-secondary p-3"
                >

                  <div className="flex items-center gap-3">

                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-lg ${item.background} ${item.color}`}
                    >

                      <Hand size={20} />

                    </div>

                    <div>

                      <p className="text-sm font-medium">

                        {item.label}

                      </p>

                      <p className="mt-1 text-xs text-muted">

                        {item.hand?.landmarks.length ?? 0}
                        {" "}landmarks

                      </p>

                    </div>

                  </div>

                  <div
                    className={`flex items-center gap-1.5 text-xs ${
                      item.hand
                        ? "text-success"
                        : "text-muted"
                    }`}
                  >

                    <span
                      className={`h-2 w-2 rounded-full ${
                        item.hand
                          ? "bg-success"
                          : "bg-muted"
                      }`}
                    />

                    {item.hand
                      ? "Detected"
                      : "Not detected"}

                  </div>

                </div>
              ))}

            </div>

          </section>

          {/* SESSION STATISTICS */}

          <section className="panel p-5">

            <div className="flex items-center gap-2">

              <Activity
                size={19}
                className="text-primary"
              />

              <h2 className="font-semibold">
                Session Statistics
              </h2>

            </div>

            <div className="mt-5 flex items-center justify-between gap-3">

              <span className="text-sm text-muted">

                Hand Presence Rate

              </span>

              <span className="font-mono text-xl font-bold text-primary">

                {detectionRate.toFixed(1)}%

              </span>

            </div>

            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-border">

              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, detectionRate)
                  )}%`,
                }}
              />

            </div>

            <div className="mt-5 space-y-4 text-sm">

              <div className="flex justify-between gap-3">

                <span className="text-muted">
                  Frames with hands
                </span>

                <span className="font-mono">
                  {detectedFrames}
                </span>

              </div>

              <div className="flex justify-between gap-3">

                <span className="text-muted">
                  Frames without hands
                </span>

                <span className="font-mono">

                  {processedFrames - detectedFrames}

                </span>

              </div>

              <div className="flex justify-between gap-3">

                <span className="text-muted">
                  Total processed
                </span>

                <span className="font-mono">
                  {processedFrames}
                </span>

              </div>

            </div>

            <p className="mt-4 text-xs leading-5 text-muted">

              Persentase frame berhasil diproses yang
              mengandung tangan terdeteksi, bukan
              akurasi model klasifikasi.

            </p>

          </section>

          {/* SYSTEM INFORMATION */}

          <section className="panel p-5">

            <div className="flex items-center gap-2">

              <Cpu
                size={19}
                className="text-primary"
              />

              <h2 className="font-semibold">
                Detection Engine
              </h2>

            </div>

            <div className="mt-5 space-y-4 text-sm">

              {[
                {
                  label: "Framework",
                  value: "MediaPipe",
                },
                {
                  label: "Backend",
                  value: "FastAPI",
                },
                {
                  label: "Endpoint",
                  value: "/detect",
                },
                {
                  label: "Input Resolution",
                  value: "640 × 480",
                },
                {
                  label: "Maximum Hands",
                  value: MAX_HANDS,
                },
                {
                  label: "Landmarks / Hand",
                  value: LANDMARKS_PER_HAND,
                },
                {
                  label: "Coordinates",
                  value: "X, Y, Z",
                },
                {
                  label: "Frame Interval",
                  value: `${FRAME_INTERVAL} ms`,
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-3"
                >

                  <span className="text-muted">

                    {item.label}

                  </span>

                  <span className="text-right font-mono text-xs font-medium">

                    {item.value}

                  </span>

                </div>
              ))}

            </div>

          </section>

        </div>

      </div>

      {/* INFORMATION PANEL */}

      <section className="panel p-5">

        <div className="flex items-start gap-3">

          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">

            <Info size={20} />

          </div>

          <div>

            <h2 className="font-semibold">
              About Hand Detection
            </h2>

            <p className="mt-2 text-sm leading-6 text-muted">

              MediaPipe mendeteksi 21 titik landmark
              pada setiap tangan, meliputi pergelangan
              tangan, persendian, dan ujung jari.
              Setiap landmark memiliki koordinat X, Y,
              dan Z yang menjadi dasar ekstraksi fitur
              untuk pengenalan alfabet BISINDO.

            </p>

            <p className="mt-2 text-sm leading-6 text-muted">

              Halaman ini hanya melakukan deteksi
              landmark tanpa menjalankan klasifikasi
              alfabet menggunakan Random Forest.

            </p>

          </div>

        </div>

      </section>

    </main>
  );
}
