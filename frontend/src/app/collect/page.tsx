
"use client";

import { useEffect, useRef, useState } from "react";

type Landmark = {
  x: number;
  y: number;
  z: number;
};

type Hand = {
  handedness: string;
  landmarks: Landmark[];
};

type DetectionResult = {
  detected: boolean;
  num_hands: number;
  hands: Hand[];
};

const API_URL = "http://127.0.0.1:8000";
const TARGET_SAMPLES = 30;
const CAPTURE_INTERVAL = 2000;

export default function CollectPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const runningRef = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [recording, setRecording] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);

  const [label, setLabel] = useState("C");
  const [participantId, setParticipantId] = useState("P01");
  const [sessionId, setSessionId] = useState("TEST02");

  const [sampleCount, setSampleCount] = useState(0);
  const [numHands, setNumHands] = useState(0);
  const [message, setMessage] = useState("");

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => setTimeout(resolve, ms));

  useEffect(() => {
    canvasRef.current = document.createElement("canvas");

    return () => {
      runningRef.current = false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  async function startCamera() {
    try {
      setMessage("");

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: 640,
          height: 480,
          facingMode: "user",
        },
        audio: false,
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraActive(true);
    } catch (error) {
      console.error(error);
      setMessage("Gagal mengakses kamera.");
    }
  }

  function stopRecording() {
    runningRef.current = false;
    setRecording(false);
    setCountdown(null);
    setMessage("Pengumpulan dihentikan.");
  }

  function stopCamera() {
    stopRecording();

    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setCameraActive(false);
    setNumHands(0);
  }

  async function detectCurrentFrame(): Promise<DetectionResult> {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas || video.readyState < 2) {
      throw new Error("Kamera belum siap.");
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext("2d");

    if (!ctx) {
      throw new Error("Canvas tidak tersedia.");
    }

    ctx.drawImage(video, 0, 0);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.85);
    });

    if (!blob) {
      throw new Error("Gagal mengambil gambar.");
    }

    const formData = new FormData();
    formData.append("file", blob, "sample.jpg");

    const response = await fetch(`${API_URL}/detect`, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      throw new Error("Deteksi tangan gagal.");
    }

    return response.json();
  }

  async function saveSample(hands: Hand[]) {
    const response = await fetch(`${API_URL}/collect`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        label,
        participant_id: participantId.trim(),
        session_id: sessionId.trim(),
        hands,
      }),
    });

    if (!response.ok) {
      throw new Error("Gagal menyimpan sampel.");
    }
  }

  async function startRecording() {
    if (!cameraActive || runningRef.current) return;

    if (!participantId.trim() || !sessionId.trim()) {
      setMessage("Participant ID dan Session ID wajib diisi.");
      return;
    }

    runningRef.current = true;
    setRecording(true);
    setSampleCount(0);
    setMessage("Bersiap untuk merekam...");

    for (let i = 3; i > 0; i--) {
      if (!runningRef.current) return;

      setCountdown(i);
      await sleep(1000);
    }

    if (!runningRef.current) return;

    setCountdown(null);
    setMessage("Pengumpulan dataset berlangsung...");

    let saved = 0;

    while (runningRef.current && saved < TARGET_SAMPLES) {
      try {
        const detection = await detectCurrentFrame();

        if (!runningRef.current) break;

        setNumHands(detection.num_hands);

        if (detection.detected) {
          await saveSample(detection.hands);

          if (!runningRef.current) break;

          saved++;
          setSampleCount(saved);
          setMessage(
            `Sampel ${saved}/${TARGET_SAMPLES} berhasil disimpan.`
          );
        } else {
          setMessage("Tangan tidak terdeteksi. Coba posisikan ulang.");
        }
      } catch (error) {
        console.error(error);
        setMessage("Terjadi kesalahan saat pengumpulan data.");
        runningRef.current = false;
        break;
      }

      if (runningRef.current && saved < TARGET_SAMPLES) {
        await sleep(CAPTURE_INTERVAL);
      }
    }

    if (runningRef.current && saved >= TARGET_SAMPLES) {
      setMessage("Target 30 sampel berhasil dikumpulkan!");
    }

    runningRef.current = false;
    setRecording(false);
    setCountdown(null);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 p-8">
      <h1 className="text-3xl font-bold">
        Auto Capture Dataset BISINDO
      </h1>

      <p>
        Pengumpulan dataset landmark tangan secara otomatis.
      </p>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-2">
          Alfabet
          <select
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            disabled={recording}
            className="rounded border bg-black p-3"
          >
            {["A", "B", "C", "D", "E"].map((letter) => (
              <option key={letter} value={letter}>
                {letter}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-2">
          Participant ID
          <input
            value={participantId}
            onChange={(e) => setParticipantId(e.target.value)}
            disabled={recording}
            className="rounded border bg-black p-3"
          />
        </label>

        <label className="flex flex-col gap-2">
          Session ID
          <input
            value={sessionId}
            onChange={(e) => setSessionId(e.target.value)}
            disabled={recording}
            className="rounded border bg-black p-3"
          />
        </label>
      </div>

      <div className="relative overflow-hidden rounded-xl border bg-black">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="aspect-video w-full object-contain"
        />

        {countdown !== null && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <span className="text-8xl font-bold text-white">
              {countdown}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        {!cameraActive ? (
          <button
            onClick={startCamera}
            className="rounded bg-green-600 px-5 py-3 font-semibold text-white"
          >
            Aktifkan Kamera
          </button>
        ) : (
          <button
            onClick={stopCamera}
            className="rounded bg-red-600 px-5 py-3 font-semibold text-white"
          >
            Matikan Kamera
          </button>
        )}

        {!recording ? (
          <button
            onClick={startRecording}
            disabled={!cameraActive}
            className="rounded bg-blue-600 px-5 py-3 font-semibold text-white disabled:opacity-50"
          >
            Mulai Auto Capture
          </button>
        ) : (
          <button
            onClick={stopRecording}
            className="rounded bg-yellow-500 px-5 py-3 font-semibold text-black"
          >
            Stop Recording
          </button>
        )}
      </div>

      <div className="rounded-lg border p-5">
        <p className="mb-2 font-semibold">
          Progress: {sampleCount}/{TARGET_SAMPLES}
        </p>

        <div className="h-4 overflow-hidden rounded-full bg-gray-700">
          <div
            className="h-full bg-green-500 transition-all"
            style={{
              width: `${(sampleCount / TARGET_SAMPLES) * 100}%`,
            }}
          />
        </div>

        <p className="mt-3">
          Jumlah tangan terdeteksi: {numHands}
        </p>

        <p className="mt-2 text-sm">{message}</p>
      </div>

      <p className="text-sm text-gray-400">
        Data disimpan ke backend/data/bisindo_dataset.csv.
        Gunakan gestur yang telah diverifikasi dan variasikan
        posisi tangan selama pengumpulan.
      </p>
    </main>
  );
}
