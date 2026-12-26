import { createRoot } from "react-dom/client";
import { App } from "./App";
import { Quick } from "./screens/Quick";
import "./styles.css";

if (/Windows NT 1/.test(navigator.userAgent) && "__TAURI_INTERNALS__" in window && (window as { __NIOBIUM_MICA__?: boolean }).__NIOBIUM_MICA__) document.documentElement.dataset.mica = "";
// Dropped files must never replace the app itself.
for (const t of ["dragover", "drop"]) window.addEventListener(t, (e) => e.preventDefault());

createRoot(document.getElementById("root")!).render(location.hash === "#quick" ? <Quick /> : <App />);
