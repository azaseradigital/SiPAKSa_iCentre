import { createRoot } from "react-dom/client";
import App from "./App";
import "./globals.css";
import "./styles/student-card.css";
import { ThemeProvider } from "./components/ThemeProvider";
import { Toaster } from "./components/ui/toaster"; // Import Toaster component

createRoot(document.getElementById("root")!).render(
  // Menonaktifkan React.StrictMode untuk mengatasi masalah inisialisasi kamera
  // dengan pustaka pihak ketiga seperti html5-qrcode di lingkungan pengembangan.
  // Ini dapat diaktifkan kembali untuk produksi atau setelah masalah teratasi.
  // <React.StrictMode>
    <ThemeProvider defaultTheme="system" storageKey="vite-ui-theme" attribute="class">
      <App />
      <Toaster /> {/* Add Toaster component here */}
    </ThemeProvider>
  // </React.StrictMode>
);