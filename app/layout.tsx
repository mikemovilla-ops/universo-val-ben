import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import Providers from "./providers";
import Navbar from "@/components/Navbar";
import BottomNav from "@/components/BottomNav";
import Footer from "@/components/Footer";
import VersionPopup from "@/components/VersionPopup";
import BarraVerComo from "@/components/BarraVerComo";
import IndicadorCarga from "@/components/IndicadorCarga";
import { getViewer } from "@/lib/sesion";
import { recetasPendientes } from "@/lib/avisos";
import { Suspense } from "react";

// Fuentes dentro del proyecto (app/fonts, de Fontsource, licencia OFL) en
// vez de next/font/google: así el build no depende de descargarlas de
// Google en cada compilación (en GitHub Actions Google a veces devuelve una
// respuesta que next/font no entiende y el build falla).
const display = localFont({
  src: "./fonts/fraunces.woff2",
  weight: "100 900",
  variable: "--font-display",
  display: "swap",
});

const body = localFont({
  src: "./fonts/inter.woff2",
  weight: "100 900",
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Universo Val-Ben",
  description: "La app de la familia Val-Ben: árbol familiar, recetas y álbum de fotos",
  // Al guardarla en la pantalla de inicio del iPhone: se abre a pantalla
  // completa (sin la barra de Safari) y con este nombre bajo el icono
  // (app/apple-icon.png, generado desde logo1.png — ver README).
  appleWebApp: { capable: true, title: "Val-Ben", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#1B080C" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Puntito en "Recetas" si te toca alguna (pedida a ti o que estás
  // escribiendo), como el de "Foro" en Tarados Malibú.
  const { pedidas, escribiendo } = await recetasPendientes(await getViewer());
  const avisoRecetas = pedidas + escribiendo > 0;

  return (
    <html lang="es">
      <body
        className={`${display.variable} ${body.variable} font-body bg-nogal text-crema flex min-h-screen flex-col fondo-arbol`}
      >
        <Providers>
          {/* useSearchParams necesita un Suspense alrededor */}
          <Suspense fallback={null}>
            <IndicadorCarga />
          </Suspense>
          <BarraVerComo />
          <Navbar avisoRecetas={avisoRecetas} />
          <main className="flex-1">{children}</main>
          <Footer />
          <VersionPopup />
          <BottomNav avisoRecetas={avisoRecetas} />
        </Providers>
      </body>
    </html>
  );
}
