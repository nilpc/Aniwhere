"use client";

import { useEffect, useRef, useState } from "react";
import type Hls from "hls.js";
import { releaseMedia, type Episode } from "./playback";
import { currentSlot, episodeSync } from "./episodeSync";

export function useEpisode(episode: string) {
  const video = useRef<HTMLVideoElement>(null);
  const adaptive = useRef<Hls | null>(null);
  const [levels,setLevels] = useState<number[]>([]);
  const [quality,setQuality] = useState(-1);
  function chooseQuality(index:number) {
    if (!adaptive.current || (index!==-1 && !levels[index])) return;
    adaptive.current.nextLevel=index;
    setQuality(index);
  }
  const [item, setItem] = useState<Episode>();
  const [failure, setFailure] = useState("");
  const [retryable, setRetryable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [paused, setPaused] = useState(true);
  const [ended, setEnded] = useState(false);
  const [time, setTime] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const position = useRef(0);
  const sync = useRef<ReturnType<typeof episodeSync> | null>(null);
  const [warning,setWarning] = useState("");
  const [signIn,setSignIn] = useState(false);
  const [captions,setCaptions] = useState(false);
  const [autoplay,setAutoplay] = useState(false);
  const [resume,setResume] = useState(false);
  function preferences(cc:boolean,auto:boolean) {
    setCaptions(cc);
    setAutoplay(auto);
    void sync.current?.preferences({language:cc?"en":"off",autoplay:auto});
  }
  function startOver() {
    const player = video.current!;
    player.currentTime = 0;
    position.current = 0;
    setTime(0);
    setResume(false);
    sync.current?.save(0);
    player.play().catch(() => setPaused(true));
  }

  useEffect(() => {
    const player = video.current!;
    const controller = new AbortController();
    const {signal} = controller;
    let stream: Hls | undefined;
    let timeout: ReturnType<typeof setTimeout>;
    let failed = false;
    let started = false, finished = false;
    const opened=performance.now();
    let stalledAt=0;
    function metric(event:"startup"|"failure"|"stall",since:number) {
      const ms=Math.min(600000,Math.round(performance.now()-since));
      void fetch("/api/viewer",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"signal",event,ms}),signal}).catch(()=>{});
    }
    let interval: ReturnType<typeof setInterval> | undefined;
    function save() {
      if (!started || failed || finished) return;
      const last = player.seeking || !player.readyState ? position.current : player.currentTime;
      sync.current?.save(last,player.ended);
    }
    function fail(message: string, recoverable = true) {
      if (signal.aborted || failed) return;
      save();
      if (!started && sync.current) metric("failure",opened);
      failed = true;
      clearTimeout(timeout);
      setFailure(message);
      setRetryable(recoverable);
      setLoading(false);
      stream?.stopLoad();
      player.pause();
    }
    function waiting() {
      if (failed || signal.aborted) return;
      setLoading(true);
      clearTimeout(timeout);
      timeout = setTimeout(() => fail("The video took too long to load."), 10000);
    }
    function ready() {
      clearTimeout(timeout);
      setLoading(false);
    }
    function updateTime() {
      if (failed || !player.readyState || player.seeking) return;
      position.current = player.currentTime;
      setTime(player.currentTime);
    }
    function listen(event: string, callback: () => void) {
      player.addEventListener(event, callback, {signal});
    }
    async function load() {
      waiting();
      const response = await fetch("/api/playback/" + encodeURIComponent(episode), {
        signal, cache: "no-store", method:"POST", headers:{"X-Profile":currentSlot()},
      });
      if (signal.aborted || failed) return;
      if (response.status === 401) {
        setSignIn(true);
        return fail("Sign in to watch this episode.",false);
      }
      if (response.status === 404) return fail("This episode is unavailable.", false);
      if (!response.ok) throw new Error();
      const data: Episode = await response.json();
      if (signal.aborted || failed) return;
      const restart = new URLSearchParams(location.search).get("start") === "0";
      if (restart) history.replaceState(history.state,"",location.pathname);
      // Retry can follow a login or profile change in another tab. Always
      // restore the authorized profile's checkpoint, never a previous viewer's.
      const start = restart || data.completed ? 0 : data.position;
      position.current = start;
      setTime(start);
      setSignIn(false);
      setWarning("");
      setResume(start > 0);
      setCaptions(data.language==="en");
      setAutoplay(data.autoplay);
      sync.current = episodeSync(data,status => {
        if (signal.aborted) return;
        if (status === 401) {
          // An expired play grant can be replaced while the login is valid.
          // If the login also expired, the new request opens the sign-in flow.
          fail("Playback session expired. Retry to reconnect.");
        } else setWarning(status===409 ? "Newer changes on another device. Reload to sync." : "Changes not saved. Reload to reconnect.");
      });
      setItem(data);
      player.addEventListener("loadedmetadata", () => {
        if (failed) return;
        if (start > 0) player.currentTime = Math.min(start, data.duration - .1);
        player.play().catch(() => {
          if (!signal.aborted && !failed) { ready(); setPaused(true); }
        });
      }, {signal, once:true});
      listen("playing", () => {
        if (!started) metric("startup",opened);
        if (stalledAt) { metric("stall",stalledAt); stalledAt=0; }
        if (!started || finished) {
          if (finished || restart || data.completed) sync.current?.save(0);
          started = true;
          finished = false;
        }
        ready(); setPaused(false); setEnded(false);
      });
      interval = setInterval(() => { if (!player.paused) save(); },3000);
      window.addEventListener("pagehide",save,{signal});
      listen("pause", () => { setPaused(true); save(); });
      listen("ended", () => {
        finished=true;
        sync.current?.save(data.duration,true);
        ready(); setEnded(true); setPaused(true);
      });
      listen("timeupdate", updateTime);
      listen("seeking", waiting);
      listen("seeked", () => { updateTime(); save(); setEnded(player.ended); if (player.readyState >= 2) ready(); });
      listen("canplay", ready);
      listen("waiting", () => {
        if (started && !stalledAt && !player.paused && !player.seeking) stalledAt=performance.now();
        waiting();
      });
      listen("error", () => fail("The video stream was interrupted."));
      if (player.canPlayType("application/vnd.apple.mpegurl")) {
        player.src = data.manifest;
      } else {
        const {default: Hls} = await import("hls.js");
        if (signal.aborted || failed) return;
        if (!Hls.isSupported()) return fail("This browser cannot play HLS. Try a different browser.", false);
        stream = new Hls({xhrSetup: xhr => {xhr.withCredentials = true;}});
        adaptive.current=stream;
        stream.on(Hls.Events.MANIFEST_PARSED,(_,data)=>{
          if (!signal.aborted) setLevels(data.levels.map(level=>level.height));
        });
        stream.on(Hls.Events.ERROR, (_, event) => {
          if (event.fatal) fail("The video stream was interrupted.");
        });
        stream.loadSource(data.manifest);
        stream.attachMedia(player);
      }
    }
    load().catch(() => fail("Could not load this episode."));
    return () => {
      save();
      clearInterval(interval);
      adaptive.current = null;
      sync.current = null;
      clearTimeout(timeout);
      releaseMedia(player, controller, stream);
    };
  }, [episode, attempt]);

  async function retry() {
    setRetryable(false);
    await sync.current?.flush();
    setRetryable(true);
    setFailure("");
    setLoading(true);
    setEnded(false);
    setQuality(-1);
    setLevels([]);
    setAttempt(n => n + 1);
  }
  return {video, item, levels, quality, chooseQuality, loading, failure, retryable, retry, attempt, time, paused, ended,
    signIn,warning,captions,autoplay,preferences,resume,startOver};
}
