import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { AdminAccess } from "./auth/AdminAccess";

const root = document.getElementById("root");
if (!root) throw new Error("Could not find #root.");

createRoot(root).render(
  <StrictMode>
    <AdminAccess />
  </StrictMode>,
);
