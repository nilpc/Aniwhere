import {readFileSync} from "node:fs";

export function credentials() {
  const file=process.env.PG_PASSWORD_FILE;
  if (!file) throw Error("Missing database role secret");
  const password=readFileSync(file,"utf8").trim();
  if (!/^[a-f0-9]{64}$/.test(password)) throw Error("Invalid database role secret");
  return {password,connectionTimeoutMillis:5000};
}
