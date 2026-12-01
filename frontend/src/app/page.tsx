import PredictPage from "./predict/page";

export default function HomePage() {
  return (
    <div className="hero-background min-h-[75vh]">
      <div className="site-container py-10 sm:py-14">
        <PredictPage />
      </div>
    </div>
  );
}