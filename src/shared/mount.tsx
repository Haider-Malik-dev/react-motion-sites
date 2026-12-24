import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "./base.css";

export function mount(app: ReactNode) {
  const root = document.getElementById("root");
  if (!root) throw new Error("Missing #root");
  createRoot(root).render(<StrictMode>{app}</StrictMode>);
}
