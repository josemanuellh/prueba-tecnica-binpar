import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { Cabecera } from "@/components/comunes/Cabecera";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--fuente" });

export const metadata: Metadata = {
  title: { default: "Caída perpetua: la gravedad, probándola", template: "%s · Caída perpetua" },
  description:
    "Aprende la ley de gravitación universal disparando el cañón de Newton, con un tutor que maneja el laboratorio contigo, y explora seis órbitas de tres cuerpos.",
};
export const viewport: Viewport = { themeColor: "#e4e8e8" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={archivo.variable} data-scroll-behavior="smooth">
      <body>
        <a className="boton saltar" href="#contenido">Saltar al contenido</a>
        <Cabecera />
        <main id="contenido" tabIndex={-1}>{children}</main>
      </body>
    </html>
  );
}
