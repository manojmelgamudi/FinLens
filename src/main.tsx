import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "@/src/App.tsx";
import "@/src/index.css";
import { initViewportManager } from "@/src/features/core/utils/viewportManager";

console.log('FinLens Version: 1.0.32');

initViewportManager();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {" "}
    <App />{" "}
  </StrictMode>,
);
