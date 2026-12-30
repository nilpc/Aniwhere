import {Pool} from "pg";
import {existsSync,readFileSync,writeFileSync,renameSync} from "node:fs";
import {randomBytes} from "node:crypto";

const db=new Pool();
const localPlayback=!process.env.PUBLIC_ORIGIN;
async function migrate() {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(21867)");
    for (const file of ["001.sql","002.sql","003.sql","004.sql","005.sql","006.sql","007.sql","008.sql","009.sql"]) await client.query(readFileSync(file, "utf8"));
    for (const item of localPlayback ? JSON.parse(readFileSync("catalog.json", "utf8")) : []) {
      await client.query(
        "INSERT INTO titles(id,title,genre,type,story) VALUES($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING",
        [item.id, item.title, item.genre, item.type, item.story]);
      for (const [season, names] of (item.seasons || []).entries()) {
        for (const [index, name] of names.entries()) {
          await client.query("INSERT INTO episodes(title_id,season,number,name) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
            [item.id,season+1,index+1,name]);
        }
      }
    }
    if (localPlayback) {
      await client.query(`INSERT INTO episode_media
        (episode_key,title_id,season,number,duration_seconds,manifest,captions,published,
         intro_start,intro_end,credits_start,thumbnails)
        VALUES ('neon-ronin-s1e1',5,1,1,15,'neon-ronin.m3u8','neon-ronin.vtt',true,0,3,12,'neon-ronin.jpg'),
               ('neon-ronin-s1e2',5,1,2,15,'blade-in-rain.m3u8','blade-in-rain.vtt',true,0,3,12,'blade-in-rain.jpg')
        ON CONFLICT (title_id,season,number) DO UPDATE
          SET intro_start=excluded.intro_start,intro_end=excluded.intro_end,
              credits_start=excluded.credits_start,thumbnails=excluded.thumbnails
          WHERE episode_media.episode_key=excluded.episode_key AND episode_media.thumbnails IS NULL`);
    }
    await client.query("DELETE FROM playback_sessions WHERE expires_at <= now()");
    const rotate=process.argv.includes("--rotate");
    const changes:string[]=[];
    for (const role of ["aniwhere_app","aniwhere_publish","aniwhere_backup"]) {
      const file="/keys/"+role+"/password";
      const password=rotate || !existsSync(file) ? randomBytes(32).toString("hex") : readFileSync(file,"utf8");
      if (!/^[a-f0-9]{64}$/.test(password)) throw Error("Invalid role password");
      writeFileSync(file+".tmp",password,{mode:0o600});
      changes.push(file);
      await client.query("ALTER ROLE "+role+" PASSWORD '"+password+"'");
    }
    if (process.argv.includes("--revoke-sessions")) await client.query("DELETE FROM viewer_sessions");
    await client.query("COMMIT");
    for (const file of changes) renameSync(file+".tmp",file);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally { client.release(); }
}
migrate().catch(()=>{console.error("Migration failed");process.exitCode=1;}).finally(()=>db.end());
