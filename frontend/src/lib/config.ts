
export const APP_CONFIG = {
  name: "BISINDO Vision",

  description:
    "Real-time Indonesian Sign Language Recognition System",

  version: "1.0.0",

  apiUrl:
    process.env.NEXT_PUBLIC_API_URL ||
    "http://127.0.0.1:8000",

  model: {
    name: "Random Forest",
    version: "V3",

    accuracy: 90,

    datasetSamples: 471,
    trainingSamples: 321,
    testingSamples: 150,

    participants: 1,

    rawFeatures: 126,
    geometricFeatures: 72,
    totalFeatures: 198,

    confidenceThreshold: 0.7,

    labels: ["A", "B", "C", "D", "E"],
  },

  technology: [
    "MediaPipe",
    "Random Forest",
    "FastAPI",
    "Next.js",
    "TypeScript",
    "Tailwind CSS",
  ],
} as const;
