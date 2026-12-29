import { Composition, registerRoot } from "remotion";
import { SpotlightPromo, size } from "./SpotlightPromo";
import catalog from "../public/catalog.json";
const accents = ["#fb3451", "#d854ff", "#ff9944", "#55eac1"];
function Promos() {
  return (
    <>
      {[5, 2, 1, 3].map((id, index) => {
        const name = catalog.find((title) => title.id === id)!.title;
        return (
          <Composition
            key={id}
            id={name.replaceAll(" ", "")}
            component={SpotlightPromo}
            {...size}
            defaultProps={{ id, name, accent: accents[index] }}
          />
        );
      })}
    </>
  );
}
registerRoot(Promos);
