import { createRoot } from "react-dom/client";
import { App } from "./App";
import { Quick } from "./screens/Quick";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/controls.css";
import "./styles/shell.css";
import "./styles/home.css";
import "./styles/past.css";
import "./styles/page.css";
import "./styles/lists.css";
import "./styles/settings.css";
import "./styles/overlays.css";

// Dropped files must never replace the app itself.
for (const t of ["dragover", "drop"]) window.addEventListener(t, (e) => e.preventDefault());

createRoot(document.getElementById("root")!).render(location.hash === "#quick" ? <Quick /> : <App />);
