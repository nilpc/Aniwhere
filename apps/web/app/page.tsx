import MotionLayer from "../components/MotionLayer";
import Script from "next/script";

function CatalogSkeleton() {
  return (
    <div className="skeleton" role="status" aria-label="Loading titles">
      <div />
      {Array.from({ length: 6 }, (_, index) => (
        <i key={index} />
      ))}
    </div>
  );
}

export default function Page() {
  return (
    <>
      <div id="ani" data-catalog="/api/catalog">
        <CatalogSkeleton />
      </div>
      <noscript>
        Enable JavaScript to browse Aniwhere and play previews.
      </noscript>
      <MotionLayer />
      <Script type="module" src="/site.js" strategy="afterInteractive" />
    </>
  );
}
