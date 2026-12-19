import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import "./workspace.css"
import { initAppearance } from "./components/admin/appearance"
import App from "./App.tsx"

initAppearance()

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
