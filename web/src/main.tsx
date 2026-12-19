import "@fontsource-variable/nunito";
import "@fontsource-variable/inter";
import "@fontsource-variable/baloo-2";
import "./styles/tokens.css";
import "./styles/app.css";
import "./styles/kid.css";
import "./styles/parent.css";
import "./styles/figma.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
