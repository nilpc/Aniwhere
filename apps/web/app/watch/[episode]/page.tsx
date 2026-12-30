import EpisodePlayer from "../../../components/EpisodePlayer";

export default async function Watch({params}: {params: Promise<{episode: string}>}) {
  const {episode} = await params;
  return <EpisodePlayer key={episode} episode={episode} />;
}
