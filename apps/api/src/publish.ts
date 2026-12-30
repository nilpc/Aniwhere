import {Client} from "pg";
import {credentials} from "./database";
import {existsSync,readdirSync,readFileSync,rmSync,statSync} from "node:fs";
import {input,packageMedia,type Job} from "./packageMedia";

// Only the one-shot Compose operator service has both the source mount and write access.
async function run() {
  const [command,arg] = process.argv.slice(2);
  const db=new Client(credentials());
  await db.connect();
  try {
    await db.query("SELECT pg_advisory_lock(21868)");
    if (command==="inventory" || command==="prune") {
      const root="/home/node/objects/";
      if (!existsSync(root)) return;
      const referenced=await db.query("SELECT DISTINCT left(asset,36) AS version FROM episode_media,unnest(assets) asset");
      const keep=new Set(referenced.rows.map(row=>row.version));
      const cutoff=Date.now()-30*86400000;
      const old=readdirSync(root,{withFileTypes:true}).filter(entry=>
        entry.isDirectory() && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(entry.name) &&
        !keep.has(entry.name) && statSync(root+entry.name).mtimeMs<cutoff);
      console.log("Unreferenced packages older than 30 days",old.length);
      if (command==="prune") {
        if (arg!=="--backup-verified") throw Error("Verify retention and backup first");
        for (const entry of old) rmSync(root+entry.name,{recursive:true});
      }
      return;
    }
    if (command==="hide-title" || command==="show-title") {
      if (!/^\d+$/.test(arg)) throw Error("Invalid title");
      await db.query("BEGIN");
      const changed=await db.query("UPDATE titles SET published=$2 WHERE id=$1",[arg,command==="show-title"]);
      if (!changed.rowCount) throw Error("Unknown title");
      await db.query(`DELETE FROM playback_sessions USING episode_media m
        WHERE playback_sessions.episode_key=m.episode_key AND m.title_id=$1`,[arg]);
      await db.query("COMMIT");
      return;
    }
    if (command==="withdraw") {
      await db.query("BEGIN");
      const changed=await db.query("UPDATE episode_media SET published=false WHERE episode_key=$1",[arg]);
      if (!changed.rowCount) throw Error("Unknown episode");
      await db.query("DELETE FROM playback_sessions WHERE episode_key=$1",[arg]);
      await db.query("UPDATE publication_jobs SET status='withdrawn',updated_at=now() WHERE episode_key=$1",[arg]);
      await db.query("COMMIT");
      return;
    }
    if (command!=="publish" || !arg?.endsWith(".json")) throw Error("Invalid job");
    const job:Job=JSON.parse(readFileSync(input(arg),"utf8"));
    const {key,titleId,season,number}=job;
    if (typeof key!=="string" || !/^[a-z0-9-]{1,64}$/.test(key) ||
        ![titleId,season,number].every(Number.isSafeInteger)) throw Error("Invalid job");
    const target=await db.query(`SELECT 1 FROM episodes e WHERE title_id=$1 AND season=$2 AND number=$3
      AND NOT EXISTS (SELECT 1 FROM episode_media m WHERE
        (m.episode_key=$4) <> ((m.title_id,m.season,m.number)=($1,$2,$3)))`,[titleId,season,number,key]);
    if (!target.rowCount) throw Error("Invalid episode mapping");
    await db.query(`INSERT INTO publication_jobs(episode_key,status) VALUES($1,'processing')
      ON CONFLICT(episode_key) DO UPDATE SET status='processing',attempts=publication_jobs.attempts+1,updated_at=now()`,[key]);
    try {
      const media=packageMedia(job);
      await db.query("BEGIN");
      await db.query(`INSERT INTO episode_media(episode_key,title_id,season,number,duration_seconds,
          manifest,captions,thumbnails,preview,assets,intro_start,intro_end,credits_start,has_audio,published)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,true)
        ON CONFLICT(episode_key) DO UPDATE SET
          duration_seconds=excluded.duration_seconds,manifest=excluded.manifest,captions=excluded.captions,
          thumbnails=excluded.thumbnails,preview=excluded.preview,assets=excluded.assets,
          intro_start=excluded.intro_start,intro_end=excluded.intro_end,credits_start=excluded.credits_start,
          has_audio=excluded.has_audio,published=true`,
        [key,titleId,season,number,media.duration,media.manifest,media.captions,media.thumbnails,
          media.preview,media.assets,job.introStart,job.introEnd,job.creditsStart,job.audio!=="silence"]);
      await db.query("DELETE FROM playback_sessions WHERE episode_key=$1",[key]);
      await db.query("UPDATE publication_jobs SET status='published',updated_at=now() WHERE episode_key=$1",[key]);
      await db.query("COMMIT");
    } catch (error) {
      await db.query("ROLLBACK");
      await db.query("UPDATE publication_jobs SET status='failed',updated_at=now() WHERE episode_key=$1",[key]);
      throw error;
    }
  } finally { await db.end(); }
}
run().then(()=>console.log("Publication operation complete")).catch(error=>{
  // Do not print subprocess arguments, connection strings or media paths.
  console.error("Publication failed",error.code ?? error.message.split("\n")[0]);
  process.exitCode=1;
});
