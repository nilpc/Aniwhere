"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { clock, markers, seekTime } from "./playback";
import { useEpisode } from "./useEpisode";
import s from "../app/episode.module.css";

const paths = {
  back: "M21 12H3m8-8-8 8 8 8",
  play: "M6 4v16l14-8z",
  pause: "M8 4v16M16 4v16",
  full: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  shrink: "M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6",
  settings: "M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  replay: "M3 11a9 9 0 1 1 2 7M3 4v7h7",
  next: "M5 5v14l11-7zM19 5v14",
};
function Icon({name}: {name: keyof typeof paths}) {
  return <svg viewBox="0 0 24 24" fill={name==="play"?"currentColor":"none"} stroke="currentColor"
    strokeWidth={name==="pause"?4:2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]} />
  </svg>;
}

export default function EpisodePlayer({episode}: {episode: string}) {
  const {video,item,levels,quality,chooseQuality,loading,failure,retry,retryable,attempt,time,paused,ended,
    signIn,warning,captions,autoplay,preferences,resume,startOver} = useEpisode(episode);
  const router = useRouter();
  const screen = useRef<HTMLElement>(null);
  const settings = useRef<HTMLButtonElement>(null);
  const [menu,setMenu] = useState(false);
  const [canFloat,setCanFloat] = useState(false);
  const [floating,setFloating] = useState(false);
  const [floatError,setFloatError] = useState(false);
  const [canExpand,setCanExpand] = useState(false);
  const [full,setFull] = useState(false);
  const [quiet,setQuiet] = useState(false);
  const [idle,setIdle] = useState(false);
  const [preview,setPreview] = useState<number | null>(null);
  const [muted,setMuted] = useState(true);
  const [volume,setVolume] = useState(1);
  function toggleMute() {
    const el=video.current!;
    if (el.volume===0) el.volume=1;
    el.muted=!el.muted;
  }
  const [speed,setSpeed] = useState(1);
  const [cue,setCue] = useState("");
  const [trackError,setTrackError] = useState(false);
  const [cancelled,setCancelled] = useState(false);
  const [seconds,setSeconds] = useState(6);
  const hide = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const revealing = useRef(false);
  const duration = item?.duration ?? 0;
  const range = item && markers(item,time);
  const next = item?.next;
  const offer = !!next && (range?.credits || ended) && !failure && !loading;
  const counting = offer && autoplay && !quiet && !cancelled;
  const active = !paused || ended;

  function showControls() {
    clearTimeout(hide.current);
    setIdle(false);
    hide.current = setTimeout(() => setIdle(true), 3000);
  }
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setQuiet(motion.matches);
    const resize = () => setFull(document.fullscreenElement === screen.current);
    const player = video.current!;
    setCanFloat(!!document.pictureInPictureEnabled && !player.disablePictureInPicture &&
      typeof player.requestPictureInPicture==="function" && typeof document.exitPictureInPicture==="function");
    setCanExpand(!!document.fullscreenEnabled || "webkitEnterFullscreen" in player);
    const floatingChanged = () => setFloating(document.pictureInPictureElement===player);
    player.addEventListener("enterpictureinpicture",floatingChanged);
    player.addEventListener("leavepictureinpicture",floatingChanged);
    const visibility = () => {
      if (document.hidden && document.pictureInPictureElement!==player) {
        video.current?.pause();
        setCancelled(true);
      }
    };
    change();
    motion.addEventListener("change",change);
    document.addEventListener("fullscreenchange",resize);
    document.addEventListener("visibilitychange",visibility);
    return () => {
      clearTimeout(hide.current);
      player.removeEventListener("enterpictureinpicture",floatingChanged);
      player.removeEventListener("leavepictureinpicture",floatingChanged);
      motion.removeEventListener("change",change);
      document.removeEventListener("fullscreenchange",resize);
      document.removeEventListener("visibilitychange",visibility);
    };
  }, []);
  useEffect(() => {
    if (!offer) setSeconds(6);
    if (!counting || !active || menu) return;
    if (seconds === 0) {
      router.push("/watch/" + next.key);
      return;
    }
    const timer = setTimeout(() => setSeconds(n => n - 1),1000);
    return () => clearTimeout(timer);
  },[offer,counting,active,menu,seconds,next,router]);

  useEffect(() => {
    const player = video.current!;
    player.playbackRate = speed;
    const element = player.querySelector("track");
    if (!element) return;
    const text=element.track;
    // Track failures do not bubble to the video. Listen before enabling cue loading.
    const unavailable=()=>{
      setTrackError(true);
      setCue("");
    };
    element.addEventListener("error",unavailable);
    if (element.readyState===HTMLTrackElement.ERROR) unavailable();
    // Render cues above our controls, including when the outer player is fullscreen.
    text.mode = captions && !trackError ? "hidden" : "disabled";
    const update = () => setCue((text.activeCues?.[0] as VTTCue)?.text ?? "");
    text.addEventListener("cuechange",update);
    update();
    return () => {
      element.removeEventListener("error",unavailable);
      text.removeEventListener("cuechange",update);
    };
  },[captions,item,attempt,speed,trackError]);

  function seek(value: number) {
    const v = video.current!;
    if (!v.readyState || failure) return;
    v.currentTime = seekTime(value,v.duration || duration);
    showControls();
  }
  function toggle() {
    const v = video.current!;
    if (!v.paused) { v.pause(); return; }
    if (v.ended) {
      setCancelled(false);
      setSeconds(6);
      v.currentTime = 0;
    }
    v.play().catch(() => showControls());
  }
  async function toggleFloating() {
    const player=video.current;
    if (!player) return;
    setFloatError(false);
    try {
      if (document.pictureInPictureElement===player) await document.exitPictureInPicture();
      else await player.requestPictureInPicture();
    } catch { setFloatError(true); }
  }
  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (screen.current?.requestFullscreen) screen.current.requestFullscreen().catch(() => {});
    else (video.current as HTMLVideoElement & {webkitEnterFullscreen?():void})?.webkitEnterFullscreen?.();
  }
  function closeMenu() {
    setMenu(false);
    setFloatError(false);
    settings.current?.focus();
  }
  const shortcut = useEffectEvent((event: KeyboardEvent) => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.defaultPrevented) return;
    if (menu) {
      if (event.key === "Escape") { event.preventDefault(); closeMenu(); }
      return;
    }
    if (!item || failure || (event.target instanceof HTMLElement &&
      event.target.matches("select,input,textarea,[contenteditable=true]"))) return;
    if (event.code === "Space" && (event.target instanceof HTMLButtonElement || event.target instanceof HTMLAnchorElement)) return;
    switch (event.key.toLowerCase()) {
      case "k": case " ": toggle(); break;
      case "arrowleft": seek(video.current!.currentTime - 5); break;
      case "arrowright": seek(video.current!.currentTime + 5); break;
      case "c": if (item.captions && !trackError) preferences(!captions,autoplay); break;
      case "m": if (item.hasAudio) toggleMute(); break;
      case "f": if (canExpand) fullscreen(); break;
      default: return;
    }
    event.preventDefault();
    showControls();
  });
  useEffect(() => {
    const key = (event: KeyboardEvent) => shortcut(event);
    window.addEventListener("keydown",key);
    return () => window.removeEventListener("keydown",key);
  }, []);

  const hidden = idle && !paused && !loading && !menu && preview == null && !failure;
  const frame = Math.max(0,Math.min(14,Math.floor((preview ?? 0)*15/(duration || 1))));
  const action = ended ? "Replay" : paused ? "Play" : "Pause";
  return <main className={s.watch} ref={screen} onPointerMove={showControls} onPointerDown={showControls}
    onFocus={showControls} data-idle={hidden}>
    <div className={s.heading}>
      <a className={s.back} href={item ? "/title/"+item.titleId : "/"}><Icon name="back"/>{item?.title ?? "Browse"}</a>
      {item && <h1>S{item.season} E{item.number} · {item.name}</h1>}
    </div>
    <div className={s.picture}>
      <video ref={video} playsInline muted={muted} crossOrigin="use-credentials"
        onVolumeChange={event=>{
          setMuted(event.currentTarget.muted);
          setVolume(event.currentTarget.volume);
        }} aria-label={item?.name ?? "Episode"}
        onPlaying={showControls} onLoadedMetadata={event => {event.currentTarget.playbackRate = speed;}}>
        {item?.captions && <track key={attempt} kind="captions" srcLang="en" label="English"
          src={item.captions}/>}
      </video>
      {!failure && <button className={s.surface} tabIndex={-1} aria-label="Toggle playback"
        onPointerDown={event => { revealing.current = hidden && event.pointerType === "touch" && matchMedia("(orientation:landscape)").matches; }}
        onClick={() => {
          if (menu) closeMenu();
          else if (!loading && !revealing.current) toggle();
          revealing.current = false;
        }}/>}
      {failure ? <div className={s.message}>
        <span role="alert">{failure}</span>
        {signIn && <a className={s.play} href={"/?signin="+encodeURIComponent(episode)}>Sign in</a>}
        {retryable && <button className={s.play} onClick={() => {
          setTrackError(false);setMenu(false);setPreview(null);retry();
        }}>Retry</button>}
      </div> : loading ? <div className={s.message} role="status">{item ? "Buffering…" : "Loading episode…"}</div>
        : paused && !menu && <button className={s.center} onClick={toggle}>
          <Icon name={ended?"replay":"play"}/>{ended ? "Replay" : "Play"}
        </button>}
      {captions && !trackError && cue && !failure && !ended && <span data-caption className={s.cue}>{cue}</span>}
    </div>
    {!failure && item && <div className={s.bottom}>
      {warning && <button className={s.skip} onClick={() => location.reload()}>{warning}</button>}
      {!menu && !loading && !ended && (paused || (resume && time < item.position + 3)) && time>0 &&
        <button className={s.skip} onClick={startOver}>Start Over</button>}
      {!menu && !loading && range?.intro && <button className={s.skip} onClick={() => seek(item.introEnd!)}>
        Skip Intro <Icon name="next"/>
      </button>}
      {offer && !menu && <div className={s.offer}>
        {counting && <button onClick={() => setCancelled(true)}>Cancel autoplay</button>}
        <a href={"/watch/"+next.key} className={s.play}><Icon name="next"/>
          <span>Next episode{counting ? " in "+seconds+"s" : ""}<small>{next.name}</small></span>
        </a>
      </div>}
      {menu && <section className={s.menu} aria-label="Playback settings" role="dialog"
        onKeyDown={event=>{
          if (event.key!=="Tab") return;
          const controls=event.currentTarget.querySelectorAll<HTMLElement>("button:enabled,input:enabled,select:enabled");
          const first=controls[0],last=controls[controls.length-1];
          if (event.target===(event.shiftKey?first:last)) {
            event.preventDefault();
            (event.shiftKey?last:first).focus();
          }
        }}>
        <div><b>Playback</b><button autoFocus aria-label="Close settings" onClick={closeMenu}>×</button></div>
        <label>Speed<select value={speed} onChange={event => setSpeed(Number(event.target.value))}>
          {[.5,.75,1,1.25,1.5,2].map(n => <option key={n} value={n}>{n}×</option>)}
        </select></label>
        {item.hasAudio && <label>Volume<input type="range" min={0} max={1} step={0.05}
          value={muted ? 0 : volume} onChange={event=>{
            const el=video.current!;
            el.volume=Number(event.target.value);
            el.muted=el.volume===0;
          }}/></label>}
        {levels.length>1 && <label>Quality<select value={quality}
          onChange={event=>chooseQuality(Number(event.target.value))}>
          <option value={-1}>Auto</option>
          {levels.map((height,index)=><option key={index} value={index}>{height}p</option>)}
        </select></label>}
        {item.captions && !trackError && <label>Captions<select value={captions?"en":"off"}
          onChange={event => preferences(event.target.value==="en",autoplay)}>
          <option value="off">Off</option><option value="en">English</option>
        </select></label>}
        <label>Autoplay next episode<input type="checkbox" checked={autoplay} onChange={event => {
          const value = event.target.checked;
          preferences(captions,value);setCancelled(false);setSeconds(6);
        }}/></label>
        {canFloat && <button className={s.floatAction} onClick={toggleFloating}>
          {floating ? "Exit picture-in-picture" : "Picture-in-picture"}
        </button>}
        {floatError && <small role="status">Picture-in-picture is unavailable right now.</small>}
        {trackError && <small role="status">Captions could not load. Video playback is still available.</small>}
        <small>{quiet ? "Reduced motion keeps the next episode manual." :
          (item.hasAudio ? "Audio" : "Silent short") + (item.captions && !trackError ? " · English captions" : "")}</small>
      </section>}
      <div className={s.controls}>
        <div className={s.timeline}>
          {preview != null && item.thumbnails && <div className={s.preview} style={{
            left:"clamp(72px,"+(preview/duration*100)+"%,100% - 72px)",
            backgroundImage:"url("+item.thumbnails+")",
            backgroundPosition:(frame%5*25)+"% "+Math.floor(frame/5)*50+"%",
          }}><span>{clock(preview)}</span></div>}
          <input type="range" aria-label="Seek" min={0} max={duration} step={.1} value={time}
            aria-valuetext={clock(time)+" of "+clock(duration)}
            style={{backgroundSize:time/duration*100+"% 4px"}}
            onPointerMove={event => {
              const rect = event.currentTarget.getBoundingClientRect();
              setPreview(Math.min(duration,Math.max(0,(event.clientX-rect.left)/rect.width*duration)));
            }}
            onPointerDown={event => setPreview(Number(event.currentTarget.value))}
            onPointerLeave={() => setPreview(null)} onPointerUp={() => setPreview(null)}
            onPointerCancel={() => setPreview(null)} onBlur={() => setPreview(null)}
            onKeyDown={event => {
              if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                event.preventDefault();
                const target = Math.min(duration,Math.max(0,video.current!.currentTime+(event.key==="ArrowLeft"?-1:1)));
                setPreview(target); seek(target);
              }
            }}
            onChange={event => seek(Number(event.target.value))}/>
        </div>
        <div className={s.row}>
          <button aria-label={action} onClick={toggle}><Icon name={ended?"replay":paused?"play":"pause"}/></button>
          <button aria-label="Back ten seconds" onClick={() => seek(video.current!.currentTime-10)}>−10</button>
          <button aria-label="Forward ten seconds" onClick={() => seek(video.current!.currentTime+10)}>+10</button>
          <span className={s.time}>{clock(time)} <span> / −{clock(Math.ceil(duration-time))}</span></span>
          {item.hasAudio && <button aria-label={muted?"Unmute":"Mute"} aria-keyshortcuts="M" onClick={toggleMute}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M3 9h4l5-4v14l-5-4H3z"/>
              <path d={muted?"m16 9 6 6m0-6-6 6":"M16 8q4 4 0 8m3-11q7 7 0 14"}/>
            </svg>
          </button>}
          {item.captions && !trackError && <button aria-label="English captions" aria-pressed={captions}
            onClick={() => preferences(!captions,autoplay)}>CC</button>}
          <button ref={settings} aria-label="Playback settings" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            <Icon name="settings"/>
          </button>
          {canExpand && <button aria-label={full?"Exit fullscreen":"Fullscreen"} onClick={fullscreen}>
            <Icon name={full?"shrink":"full"}/>
          </button>}
        </div>
      </div>
    </div>}
  </main>;
}
