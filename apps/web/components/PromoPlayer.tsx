import { Player } from "@remotion/player";
import {
  SpotlightPromo,
  size,
  type PromoProps,
} from "../promos/SpotlightPromo";
export default function PromoPlayer(props: PromoProps) {
  return (
    <Player
      component={SpotlightPromo}
      inputProps={props}
      compositionWidth={size.width}
      compositionHeight={size.height}
      durationInFrames={size.durationInFrames}
      fps={size.fps}
      autoPlay
      initiallyMuted
      controls={false}
      style={{ width: "100%", height: "100%" }}
    />
  );
}
