import Script from "next/script";
export default function Page() {
  return (
    <>
      <div id="ani" data-catalog="/api/catalog" />
      <Script type="module" src="/site.js" strategy="afterInteractive" />
    </>
  );
}
