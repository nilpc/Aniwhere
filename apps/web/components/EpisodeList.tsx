"use client";

import {useEffect, useState} from "react";
import {currentSlot} from "./episodeSync";
import {clock} from "./playback";
import styles from "../app/episode.module.css";

type Entry = {key:string; season:number; number:number; duration:number};
type History = {key:string; completed:boolean; position:number};

export default function EpisodeList({entries,seasons}:{entries:Entry[]; seasons:string[][]}) {
  const [season,setSeason] = useState(1);
  const [history,setHistory] = useState<History[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/viewer",{
      method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"load"}),
      cache:"no-store", signal:controller.signal,
    }).then(async res => {
      if (!res.ok) return;
      const user = await res.json();
      if (!controller.signal.aborted) setHistory(user?.profiles[Number(currentSlot())]?.history ?? []);
    }).catch(() => {});
    return () => controller.abort();
  },[]);
  const available = entries.filter(entry => entry.season === season && /^[a-z0-9-]+$/.test(entry.key));
  return <>
    <select className={styles.season} aria-label="Season" value={season}
      onChange={event => setSeason(Number(event.target.value))}>
      {seasons.map((_, index) => <option key={index} value={index+1}>Season {index+1}</option>)}
    </select>
    <small role="status">{available.length ? "English captions available" : "No samples available for this season yet."}</small>
    <ol className={styles.episodes}>
    {seasons[season-1].map((name,index)=>{
      const entry = available.find(row => row.number === index+1);
      if (!entry) return <li key={index} className={styles.planned}>{index+1}. {name} · Planned</li>;
      const {key,number,duration} = entry;
      const last = history.find(row => row.key===key);
      const resume = last && !last.completed && last.position > 0;
      return <li key={key}>
        <a href={"/watch/"+key}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4v16l14-8z"/></svg>
          <b>{number}. {name}</b>
          <time>{last?.completed ? "Watched" : resume ? "Resume "+clock(last.position) : clock(duration)}</time>
        </a>
        {resume && <a className={styles.restart} href={"/watch/"+key+"?start=0"}>Start Over</a>}
      </li>;
    })}
    </ol>
  </>;
}
