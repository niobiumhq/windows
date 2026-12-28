import { createRoot } from "react-dom/client";
import { App } from "./App";
import { Quick } from "./screens/Quick";
import "./styles/base.css";
import "./styles/controls.css";
import "./styles/frame.css";
import "./styles/home.css";
import "./styles/detail.css";
import "./styles/overlays.css";
import "./styles/screens.css";
import "./styles/setup.css";
import "./styles/responsive.css";

// Dropped files must never replace the app itself.
for (const t of ["dragover", "drop"]) window.addEventListener(t, (e) => e.preventDefault());

createRoot(document.getElementById("root")!).render(location.hash === "#quick" ? <Quick /> : <App />);
