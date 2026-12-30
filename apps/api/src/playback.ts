import {BadRequestException, ConflictException, NotFoundException, UnauthorizedException} from "@nestjs/common";
import {Pool} from "pg";
import {object, sessionDigest} from "./account";

export function loginDigest(token?: string) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) throw new UnauthorizedException();
  return sessionDigest(token);
}

const validId = (value:unknown) => typeof value === "string" &&
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value);

export async function openEpisode(db:Pool, episode:string, slot:number, digest:string) {
  if (!/^[a-z0-9-]{1,64}$/.test(episode)) throw new NotFoundException();
  if (![0,1,2].includes(slot)) throw new BadRequestException();
  const {rows} = await db.query(`
    WITH authorized AS (
      SELECT s.viewer_id,p.slot,p.subtitle_language,p.episode_autoplay,p.settings_revision
      FROM viewer_sessions s JOIN profiles p USING(viewer_id)
      WHERE s.digest=$1 AND s.expires_at>now() AND p.slot=$2
    ), issued AS (
      INSERT INTO playback_sessions(session_digest,slot,episode_key)
      SELECT $1,a.slot,m.episode_key FROM authorized a CROSS JOIN available_media m
      JOIN available_titles t ON t.id=m.title_id
      WHERE m.episode_key=$3 AND m.published AND t.published
      RETURNING id,episode_key
    )
    SELECT i.id AS "playbackId",t.id AS "titleId",t.title,e.name,m.season,m.number,
      m.duration_seconds AS duration,m.manifest,m.captions,m.thumbnails,m.preview,m.has_audio AS "hasAudio",
      m.intro_start AS "introStart",m.intro_end AS "introEnd",m.credits_start AS "creditsStart",
      a.slot,a.subtitle_language AS language,a.episode_autoplay AS autoplay,a.settings_revision AS "settingsRevision",
      coalesce(g.position,0) AS position,coalesce(g.completed,false) AS completed,coalesce(g.revision,0) AS revision,
      (SELECT json_build_object('key',n.episode_key,'name',ep.name,'number',n.number,'season',n.season)
       FROM available_media n JOIN episodes ep USING(title_id,season,number)
       WHERE n.title_id=m.title_id AND n.published AND (n.season,n.number)>(m.season,m.number)
       ORDER BY n.season,n.number LIMIT 1) AS next
    FROM issued i JOIN available_media m USING(episode_key)
    JOIN episodes e USING(title_id,season,number) JOIN available_titles t ON t.id=m.title_id
    CROSS JOIN authorized a LEFT JOIN episode_progress g
      ON g.viewer_id=a.viewer_id AND g.slot=a.slot AND g.episode_key=m.episode_key`,[digest,slot,episode]);
  if (!rows.length) {
    const valid = await db.query("SELECT 1 FROM viewer_sessions WHERE digest=$1 AND expires_at>now()",[digest]);
    if (!valid.rowCount) throw new UnauthorizedException();
    throw new NotFoundException();
  }
  return rows[0];
}

// Neither the profile owner nor the episode is accepted from the progress payload.
const access = `SELECT s.viewer_id,b.slot,m.*
  FROM playback_sessions b JOIN viewer_sessions s ON s.digest=b.session_digest
  JOIN available_media m ON m.episode_key=b.episode_key JOIN available_titles t ON t.id=m.title_id
  WHERE b.id=$1 AND b.session_digest=$2 AND b.expires_at>now() AND s.expires_at>now()
    AND t.published AND m.published`;

export async function authorizeFile(db:Pool, digest:string, id:string, file:string) {
  if (!validId(id)) throw new UnauthorizedException();
  const result = await db.query(`SELECT 1 FROM (${access}) a
    WHERE CASE WHEN assets IS NULL
      THEN $3 IN (manifest,captions,thumbnails,replace(manifest,'.m3u8','.mp4'))
      ELSE $3 = ANY(assets) END`,[id,digest,file]);
  if (!result.rowCount) throw new UnauthorizedException();
}

export async function saveEpisode(db:Pool,digest:string,body:unknown) {
  if (!object(body) || !validId(body.playbackId) || !Number.isSafeInteger(body.revision) ||
      Number(body.revision)<0 || Number(body.revision)>2147483646) throw new BadRequestException();
  const args=[body.playbackId,digest,body.revision];
  let sql:string;
  if (body.action==="preferences") {
    if (!["off","en"].includes(String(body.language)) || typeof body.language!=="string" ||
        typeof body.autoplay!=="boolean") throw new BadRequestException();
    args.push(body.language,body.autoplay);
    sql=`UPDATE profiles p SET subtitle_language=$4,episode_autoplay=$5,settings_revision=settings_revision+1
      FROM allowed a WHERE p.viewer_id=a.viewer_id AND p.slot=a.slot AND p.settings_revision=$3
      RETURNING p.settings_revision AS revision`;
  } else {
    if (body.action!=="checkpoint" || typeof body.position!=="number" || !Number.isFinite(body.position)
        || typeof body.completed!=="boolean") throw new BadRequestException();
    args.push(body.position,body.completed);
    sql=`INSERT INTO episode_progress(viewer_id,slot,episode_key,position,completed,revision)
      SELECT viewer_id,slot,episode_key,
        CASE WHEN $5 THEN duration_seconds ELSE greatest(0,least(duration_seconds,$4::float8)) END,$5,1
      FROM allowed a WHERE $3::integer=0 OR EXISTS (
        SELECT 1 FROM episode_progress g WHERE g.viewer_id=a.viewer_id AND g.slot=a.slot
          AND g.episode_key=a.episode_key AND g.revision=$3)
      ON CONFLICT(viewer_id,slot,episode_key) DO UPDATE SET position=excluded.position,
        completed=excluded.completed,updated_at=now(),revision=episode_progress.revision+1
      WHERE episode_progress.revision=$3 RETURNING revision`;
  }
  const result = await db.query(`WITH allowed AS (${access}), saved AS (${sql})
    SELECT (SELECT revision FROM saved) AS revision FROM allowed`,args);
  if (!result.rowCount) throw new UnauthorizedException();
  if (result.rows[0].revision == null) throw new ConflictException();
  return result.rows[0];
}
