import EpisodeList from "../../../components/EpisodeList";
import { notFound } from "next/navigation";
import styles from "../../episode.module.css";

type Title = {
  id: number; title: string; genre: string; story: string; seasons: string[][];
  samples?: {key: string; season: number; number: number; duration: number}[];
};

export default async function TitlePage({params}: {params: Promise<{id: string}>}) {
  const {id} = await params;
  const url = process.env.CATALOG_URL;
  if (!url) notFound();
  const response = await fetch(url, {cache: "no-store", signal: AbortSignal.timeout(4000)});
  if (!response.ok) throw new Error("Catalog unavailable");
  const catalog: Title[] = await response.json();
  const title = catalog.find(entry => String(entry.id) === id);
  if (!title?.samples?.length) notFound();
  return (
    <main className={styles.title}>
      <a href="/" className={styles.back}>← Browse Aniwhere</a>
      <section>
        <strong>{title.genre}</strong>
        <h1>{title.title}</h1>
        <p>{title.story}</p>
        <h2>Episode samples</h2>
        <EpisodeList entries={title.samples} seasons={title.seasons}/>
      </section>
    </main>
  );
}
