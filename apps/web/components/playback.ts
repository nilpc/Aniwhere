export type Episode = {
  playbackId:string; slot:number; position:number; completed:boolean; revision:number;
  language:"off"|"en"; autoplay:boolean; settingsRevision:number;
  titleId: number; title: string; season: number; number: number; name: string;
  preview?: string | null; hasAudio?: boolean; manifest: string; captions: string; thumbnails: string | null; duration: number;
  introStart: number | null; introEnd: number | null; creditsStart: number | null;
  next: {key: string; name: string; season: number; number: number} | null;
};

export function markers(item: Pick<Episode,"introStart"|"introEnd"|"creditsStart"|"duration">, time: number) {
  const {introStart, introEnd, creditsStart, duration} = item;
  const validCredits = creditsStart != null && creditsStart > 0 && creditsStart < duration;
  return {
    intro: introStart != null && introEnd != null && introStart >= 0 &&
      introStart < introEnd && introEnd < duration && (!validCredits || introEnd <= creditsStart) &&
      time >= introStart && time < introEnd,
    credits: validCredits && time >= creditsStart && time <= duration,
  };
}

export function clock(seconds: number) {
  const t = Math.max(0, Math.floor(seconds));
  return Math.floor(t / 60) + ":" + String(t % 60).padStart(2,"0");
}

// An HLS duration is the exclusive end of the final fragment. Some native
// players stall there. Seek inside it and let the last frames emit "ended".
export function seekTime(target: number, duration: number) {
  return Math.max(0, Math.min(duration - 0.1, target));
}

export function releaseMedia(video: HTMLVideoElement, controller: AbortController, stream?: {destroy(): void}) {
  if (controller.signal.aborted) return;
  controller.abort();
  stream?.destroy();
  video.pause();
  video.removeAttribute("src");
  video.load();
}
