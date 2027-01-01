import React from "react";
import ReactDOM from "react-dom/client";
import App from "../App";

const apiUrl = import.meta.env.VITE_API_URL;
if (apiUrl) {
  (window as unknown as { __COINHARVEST_API_URL__?: string }).__COINHARVEST_API_URL__ = apiUrl;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
