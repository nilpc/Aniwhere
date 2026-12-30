import type {Episode} from "./playback";

export function currentSlot() {
  try {
    const value = localStorage.getItem("activeProfile");
    if (value === "1" || value === "2") return value;
  } catch {}
  return "0";
}

// Serialize writes for one revision stream. Only coalesce snapshots that have
// not been sent. A stale write must never be resubmitted with a newer revision.
function writer(playbackId:string, action:string, revision:number, report:(status:number)=>void) {
  let sending = false, stopped = false;
  let pending: object | undefined;
  let inFlight:Promise<void> = Promise.resolve();
  async function drain() {
    try {
      while (pending) {
        const body = JSON.stringify({action,playbackId,revision,...pending});
        pending = undefined;
        const result = await fetch("/api/viewer",{
          method:"POST", body, keepalive:true, headers:{"Content-Type":"application/json"},
          signal:AbortSignal.timeout(8000),
        });
        if (!result.ok) { stopped = true; report(result.status); break; }
        revision = (await result.json()).revision;
      }
    } catch { stopped = true; report(503); }
    finally { sending = false; }
  }
  return (snapshot:object) => {
    if (!stopped) {
      pending = snapshot;
      if (!sending) {
        sending = true;
        inFlight = drain();
      }
    }
    return inFlight;
  };
}

export function episodeSync(data:Episode, report:(status:number)=>void) {
  const checkpoint = writer(data.playbackId,"checkpoint",data.revision,report);
  const preferences = writer(data.playbackId,"preferences",data.settingsRevision,report);
  let last = data.position;
  let complete = data.completed;
  let saved = Promise.resolve();
  return {
    preferences,
    flush: () => saved,
    save(position:number, completed=false) {
      if (!Number.isFinite(position)) return;
      const point = completed ? data.duration : Math.max(0,Math.min(position,data.duration));
      if (last === point && completed === complete) return;
      last = point;
      complete = completed;
      saved = checkpoint({position:point,completed});
    }
  };
}
