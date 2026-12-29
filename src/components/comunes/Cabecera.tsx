"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import estilos from "./Cabecera.module.css";

const ENLACES = [
  { href: "/", texto: "Aprender" },
  { href: "/galeria", texto: "Galería" },
  { href: "/buscar", texto: "Buscar órbitas" },
];

export function Cabecera() {
  const ruta = usePathname();
  return (
    <header className={estilos.cabecera}>
      <Link href="/" className={estilos.marca}>Caída perpetua</Link>
      <nav aria-label="Principal">
        <ul className={estilos.lista}>
          {ENLACES.map(({ href, texto }) => {
            const activo = href === "/" ? ruta === "/" : ruta.startsWith(href);
            return (
              <li key={href}>
                <Link href={href} className={estilos.enlace} aria-current={activo ? "page" : undefined}>
                  {texto}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
