import { AbsoluteFill, staticFile, useDelayRender, useCurrentFrame, useVideoConfig } from "remotion";
import { useLayoutEffect, useRef } from "react";
import { backdrop, paint } from "../components/streaming";
export type PromoProps = { id: number; name: string; accent: string };
const promoSurface = "#090a0e";
export const size = { width: 960, height: 540, fps: 30, durationInFrames: 450 };
export function SpotlightPromo({ id, name, accent }: PromoProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  useLayoutEffect(() => {
    const image = backdrop(id, staticFile(id === 5 ? "hero.webp" : "scenes.webp"));
    if (!image || image.naturalWidth) return;
    const handle = delayRender("Loading spotlight artwork");
    let active = true;
    image.decode().then(
      () => { if (active) continueRender(handle); },
      (error) => { if (active) cancelRender(error); },
    );
    return () => {
      active = false;
      continueRender(handle);
    };
  }, [id, delayRender, continueRender, cancelRender]);
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  useLayoutEffect(() => {
    const context = ref.current?.getContext("2d");
    if (context) paint(context, id, name, accent, frame / fps);
  }, [id, name, accent, frame, fps]);
  return (
    <AbsoluteFill style={{ backgroundColor: promoSurface }}>
      <canvas aria-hidden="true"
        style={{ width: "100%", height: "100%", maxHeight: "none" }}
        width={size.width}
        height={size.height}
        ref={ref}
      />
    </AbsoluteFill>
  );
}
