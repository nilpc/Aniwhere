import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import MotionLayer from "./MotionLayer";

const mount = document.createElement("div");
document.body.append(mount);
flushSync(() => createRoot(mount).render(<MotionLayer />));
