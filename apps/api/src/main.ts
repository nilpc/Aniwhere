import "reflect-metadata";
import { Controller, Get, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { Pool } from "pg";
import { readFileSync } from "node:fs";
const db = new Pool();
@Controller()
class Catalog {
  @Get("catalog")
  async list() {
    return (
      await db.query(
        "SELECT id,title,genre,type,story FROM titles WHERE published ORDER BY id",
      )
    ).rows;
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
  await db.query(readFileSync("001.sql", "utf8"));
  for (const item of JSON.parse(readFileSync("catalog.json", "utf8"))) {
    await db.query(
      "INSERT INTO titles(id,title,genre,type,story) VALUES($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING",
      [item.id, item.title, item.genre, item.type, item.story],
    );
  }
  const app = await NestFactory.create(App);
  await app.listen(3001, "0.0.0.0");
}
start().catch(() => {
  console.error("Catalog startup failed");
  process.exit(1);
});
