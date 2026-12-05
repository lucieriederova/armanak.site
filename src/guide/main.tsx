import { createRoot } from "react-dom/client";
import { GuideApp } from "./GuideApp";
import "../styles/index.css";
import "./guide.css";

createRoot(document.getElementById("root")!).render(<GuideApp />);
