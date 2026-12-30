import "reflect-metadata";
import { BadRequestException, Body, ConflictException, Controller, Get, Headers,
  HttpCode, HttpException, Module, NotFoundException, Param, Post, UnauthorizedException } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import {authorizeFile, loginDigest, openEpisode, saveEpisode} from "./playback";
import { Pool } from "pg";
import {credentials} from "./database";
import { hashPassword, matches, newToken, object, sessionDigest, validState } from "./account";

import {measure,counters,record} from "./metrics";

const db = new Pool({...credentials(),options:"-c aniwhere.mode="+(process.env.PUBLIC_ORIGIN?"public":"local")});
// Shared fixed windows bound expensive password hashing across replicas.
async function permit(bucket:string,limit:number,seconds:number) {
  const {rows}=await db.query(`INSERT INTO auth_limits AS a(bucket,hits,resets_at)
    VALUES($1,1,now()+$2*interval '1 second')
    ON CONFLICT(bucket) DO UPDATE SET
      hits=CASE WHEN a.resets_at<=now() THEN 1 ELSE a.hits+1 END,
      resets_at=CASE WHEN a.resets_at<=now() THEN excluded.resets_at ELSE a.resets_at END
    WHERE a.hits<$3 OR a.resets_at<=now() RETURNING hits`,[bucket,seconds,limit]);
  if (!rows.length) throw new HttpException("Try again later",429);
}

async function purgeExpired() {
  await db.query("DELETE FROM auth_limits WHERE resets_at<=now()");
  await db.query("DELETE FROM playback_sessions WHERE expires_at<=now()");
  await db.query("DELETE FROM viewer_sessions WHERE expires_at<=now()");
}
const mediaPort = Number(process.env.LOCAL_MEDIA_PORT);
const playbackEnabled = !!process.env.PUBLIC_ORIGIN ||
  (Number.isInteger(mediaPort) && mediaPort > 0 && mediaPort <= 65535);
@Controller()
class Catalog {
  @Get("catalog")
  async list() {
    const { rows } = await db.query(`
      SELECT id,title,genre,type,story,
        (SELECT json_agg(json_build_object('key',episode_key,'season',season,'number',number,
          'duration',duration_seconds) ORDER BY season,number) FROM available_media
          WHERE title_id=titles.id AND published AND $1::boolean
          ) AS samples,
        COALESCE((SELECT json_agg(names ORDER BY season) FROM (
          SELECT season,json_agg(name ORDER BY number) AS names
          FROM episodes WHERE title_id=titles.id GROUP BY season
        ) AS seasons), '[]'::json) AS seasons
      FROM available_titles titles WHERE published ORDER BY id`, [playbackEnabled]);
    return rows.map(row => ({...row, sample: row.samples?.[0] ?? null}));
  }


  @Get("playback/:episode")
  async playback(@Param("episode") episode:string, @Headers("x-session") token?:string,
                 @Headers("x-profile") slot?:string) {
    const digest = loginDigest(token);
    if (!playbackEnabled) throw new NotFoundException();
    if (!slot || !/^[012]$/.test(slot)) throw new BadRequestException();
    return openEpisode(db,episode,Number(slot),digest);
  }

  @Post("media")
  @HttpCode(204)
  async media(@Body() body:unknown, @Headers("x-session") token?:string) {
    if (!playbackEnabled || !object(body) || typeof body.id!=="string" || typeof body.file!=="string")
      throw new UnauthorizedException();
    await authorizeFile(db,loginDigest(token),body.id,body.file);
  }

  @Post("viewer")
  @HttpCode(200)
  async viewer(@Body() body: unknown, @Headers("x-session") token?: string, @Headers("x-client-ip") address?:string) {
    if (!object(body)) throw new BadRequestException();
    const { action, username, password, slot, revision, state } = body;
    if (action === "register" || action === "login") {
      if (typeof username !== "string" || !/^[a-z0-9_]{3,24}$/i.test(username) ||
          typeof password !== "string" || password.length < 12 || password.length > 128)
        throw new BadRequestException();
      const name = username.toLowerCase();
      if (process.env.PUBLIC_ORIGIN) {
        if (!address || address.length>64) throw new BadRequestException();
        await permit("client:"+sessionDigest(address),20,60);
      }
      await permit(action,action==="register"?60:180,60);
      const bucket=action+":"+sessionDigest(name);
      await permit(bucket,8,600);
      let id: number;
      if (action === "register") {
        const result = await db.query(`
          WITH added AS (
            INSERT INTO viewers(username,password_hash) VALUES($1,$2)
            ON CONFLICT DO NOTHING RETURNING id
          )
          INSERT INTO profiles(viewer_id,slot)
          SELECT id,n FROM added CROSS JOIN generate_series(0,2) AS n RETURNING viewer_id`,
          [name, await hashPassword(password)]);
        if (!result.rowCount) throw new ConflictException();
        id = result.rows[0].viewer_id;
      } else {
        const { rows } = await db.query("SELECT id,password_hash FROM viewers WHERE username=$1", [name]);
        if (!await matches(password, rows[0]?.password_hash)) throw new UnauthorizedException();
        id = rows[0].id;
      }
      await db.query("DELETE FROM auth_limits WHERE bucket=$1",[bucket]);
      const key = newToken();
      await db.query("DELETE FROM viewer_sessions WHERE expires_at <= now() OR digest=$1", [token ? sessionDigest(token) : null]);
      await db.query("INSERT INTO viewer_sessions(digest,viewer_id) VALUES($1,$2)", [sessionDigest(key), id]);
      return { token: key };
    }
    const digest = loginDigest(token);
    if (action === "signal") {
      const session=await db.query("SELECT 1 FROM viewer_sessions WHERE digest=$1 AND expires_at>now()",[digest]);
      if (!session.rowCount) throw new UnauthorizedException();
      record(body.event,body.ms);
      return {ok:true};
    }
    if (action === "checkpoint" || action === "preferences") return saveEpisode(db,digest,body);
    if (action === "logout") {
      await db.query("DELETE FROM viewer_sessions WHERE digest=$1", [digest]);
      return { ok: true };
    }
    if (action === "load") {
      const { rows } = await db.query(`
        SELECT username,p.slot,p.revision,p.state,
          coalesce((SELECT json_agg(json_build_object('key',g.episode_key,'position',g.position,
            'completed',g.completed,'duration',m.duration_seconds,'titleId',m.title_id,
            'season',m.season,'number',m.number,'name',e.name) ORDER BY g.updated_at DESC)
            FROM episode_progress g JOIN available_media m USING(episode_key)
            JOIN episodes e USING(title_id,season,number) JOIN available_titles t ON t.id=m.title_id
            WHERE g.viewer_id=p.viewer_id AND g.slot=p.slot AND m.published AND t.published
              AND (g.completed OR g.position>0)), '[]'::json) AS history
        FROM viewer_sessions s
        JOIN viewers v ON v.id=s.viewer_id JOIN profiles p ON p.viewer_id=v.id
        WHERE s.digest=$1 AND s.expires_at > now() ORDER BY slot`, [digest]);
      if (rows.length !== 3) throw new UnauthorizedException();
      return { username: rows[0].username, profiles: rows.map(({slot,revision,state,history}) => ({slot,revision,state,history})) };
    }
    if (action !== "save" || typeof username !== "string" || !/^[a-z0-9_]{3,24}$/.test(username) || typeof slot !== "number" || ![0,1,2].includes(slot) ||
        typeof revision !== "number" || !Number.isSafeInteger(revision) ||
        revision < 0 || revision > 2147483646 || !validState(state))
      throw new BadRequestException();
    const result = await db.query(`
      UPDATE profiles p SET state=$1::jsonb,revision=p.revision+1
      FROM viewer_sessions s JOIN viewers v ON v.id=s.viewer_id
      WHERE s.digest=$2 AND s.expires_at>now() AND p.viewer_id=s.viewer_id
        AND p.slot=$3 AND p.revision=$4 AND v.username=$5
      RETURNING p.revision`, [JSON.stringify(state), digest, slot, revision, username]);
    if (!result.rowCount) throw new ConflictException();
    return result.rows[0];
  }

  @Get("metrics")
  async metrics() {
    const {rows}=await db.query(`SELECT count(*) FILTER (WHERE status='failed')::int AS failed,
      count(*) FILTER (WHERE status='processing' AND updated_at<now()-interval '1 hour')::int AS stalled
      FROM publication_jobs`);
    return {...counters(),jobs:rows[0]};
  }

  @Get("health")
  async health() {
    await db.query("SELECT 1");
    return { ready: true };
  }
}
@Module({ controllers: [Catalog] })
class App {}
async function start() {
  if (process.env.PUBLIC_ORIGIN && (!process.env.PUBLIC_ORIGIN.startsWith("https://") ||
      new URL(process.env.PUBLIC_ORIGIN).origin!==process.env.PUBLIC_ORIGIN)) throw Error("Invalid public origin");
  await purgeExpired();
  setInterval(()=>purgeExpired().catch(()=>console.error("Session cleanup failed")),300000).unref();
  const app = await NestFactory.create(App);
  app.use(measure);
  await app.listen(3001, "0.0.0.0");
}
start().catch(() => {
  console.error("Catalog startup failed");
  process.exit(1);
});
