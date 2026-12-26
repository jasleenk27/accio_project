import React from "react";
import ReactDOM from "react-dom/client";
const App = React.lazy(() => import("./App"));
import Market from "./Market";
const offline = import.meta.env.MODE === "portable" || location.protocol === "file:";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <React.Suspense fallback={null}>{offline ? <App /> : <Market />}</React.Suspense>
  </React.StrictMode>,
);
