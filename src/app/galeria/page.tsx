import type { Metadata } from "next";
import { Galeria } from "@/components/orbitas/Galeria";

export const metadata: Metadata = {
  title: "Seis órbitas de tres cuerpos",
  description: "Lagrange, la figura de ocho, Butterfly I, Goggles, Moth I y Yin-Yang I, simuladas en el navegador.",
};

export default function PaginaGaleria() {
  return <Galeria />;
}
