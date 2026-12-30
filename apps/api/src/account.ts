import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";

export const sessionDigest = (key: string) => createHash("sha256").update(key).digest("hex");
export const newToken = () => randomBytes(32).toString("hex");

function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (err, result) => err ? reject(err) : resolve(result)));
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + (await derive(password, salt)).toString("hex");
}
export async function matches(password: string, stored?: string) {
  const [salt, expected] = (stored || ":").split(":");
  const key = await derive(password, salt);
  return !!expected && timingSafeEqual(key, Buffer.from(expected, "hex"));
}

export function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
const playable = (id: string) => /^[0-9]$/.test(id);
export function validState(state: unknown) {
  if (!object(state)) return false;
  return Object.entries(state).every(([key, value]) => {
    switch (key) {
      case "saved": case "finished": case "recent":
        return Array.isArray(value) && value.length <= 12 &&
          new Set(value).size === value.length &&
          value.every(id => Number.isInteger(id) && id >= 0 && id < (key === "finished" ? 10 : 12));
      case "progress": case "lastPlayed":
        return object(value) && Object.entries(value).every(([id, v]) =>
          playable(id) && typeof v === "number" && Number.isFinite(v) &&
          (key === "progress" ? v > 0 && v < 15 : Number.isSafeInteger(v) && v >= 0));
      case "seen": case "captions": case "autoNext": case "autoplay":
        return typeof value === "boolean";
      case "volume":
        return typeof value === "number" && value >= 0 && value <= 1;
      case "captionStyle":
        return value === "standard" || value === "large" || value === "contrast";
      case "favoriteGenre":
        return typeof value === "string" && /^[a-zA-Z -]{0,40}$/.test(value);
      default: return false;
    }
  });
}
