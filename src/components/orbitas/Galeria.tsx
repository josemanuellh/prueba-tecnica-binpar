"use client";

import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import { useMovimientoReducido } from "@/components/comunes/useMovimientoReducido";
import { numero } from "@/lib/formato";
import { ORBITAS } from "@/lib/orbitas/catalogo";
import { trayectoriaDe } from "@/lib/orbitas/trayectorias";
import { useGaleria, type Preferencias } from "./EstadoGaleria";
import { LienzoOrbita } from "./LienzoOrbita";
import estilos from "./Galeria.module.css";

const FAMILIAS: { valor: Preferencias["familia"]; texto: string }[] = [
  { valor: "todas", texto: "Todas" },
  { valor: "clasica", texto: "Clásicas" },
  { valor: "2013", texto: "De 2013" },
];

export function Galeria() {
  const { preferencias, cambiar, recordarPosicion, leerPosicion } = useGaleria();
  const { familia, orden, animadas } = preferencias;
  const reducido = useMovimientoReducido();
  const rejilla = useRef<HTMLUListElement>(null);

  useLayoutEffect(() => {
    const previa = leerPosicion();
    if (!previa) return;
    // Un fotograma después, para ir detrás del ajuste de scroll del propio Next.
    const peticion = requestAnimationFrame(() => {
      rejilla.current?.querySelector<HTMLElement>(`[data-slug="${previa.slug}"]`)?.focus({ preventScroll: true });
      window.scrollTo({ top: previa.scroll, behavior: "instant" });
    });
    return () => cancelAnimationFrame(peticion);
  }, [leerPosicion]);

  const visibles = ORBITAS.filter((o) => familia === "todas" || o.familia === familia).toSorted((a, b) =>
    orden === "anio" ? a.anio - b.anio : a.periodo - b.periodo,
  );

  return (
    <div className={estilos.pagina}>
      <header className={estilos.cabecera}>
        <h1>Seis caídas que se repiten</h1>
        <p>
          Tres cuerpos iguales que se atraen suelen acabar en desorden. Estos seis arranques son la excepción: pasado un
          tiempo, todo vuelve a estar como al principio.
        </p>
      </header>

      <div className={estilos.filtros}>
        <fieldset className={estilos.grupo}>
          <legend className="solo-lectores">Familia</legend>
          {FAMILIAS.map(({ valor, texto }) => (
            <label key={valor}>
              <input type="radio" name="familia" checked={familia === valor} onChange={() => cambiar({ familia: valor })} />
              {texto}
            </label>
          ))}
        </fieldset>
        <label className={estilos.orden}>
          Ordenar por
          <select value={orden} onChange={(e) => cambiar({ orden: e.target.value === "periodo" ? "periodo" : "anio" })}>
            <option value="anio">año</option>
            <option value="periodo">duración</option>
          </select>
        </label>
        <button type="button" className="boton" onClick={() => cambiar({ animadas: !animadas })}>
          {animadas && !reducido ? "Parar todas" : "Mover todas"}
        </button>
      </div>

      <ul className={estilos.rejilla} ref={rejilla}>
        {visibles.map((orbita) => (
          <li key={orbita.slug}>
            <Link
              href={`/galeria/${orbita.slug}`}
              className={estilos.tarjeta}
              data-slug={orbita.slug}
              onClick={() => recordarPosicion({ scroll: window.scrollY, slug: orbita.slug })}
            >
              <div className={estilos.placa}>
                <LienzoOrbita
                  trayectoria={trayectoriaDe(orbita)}
                  descripcion={`Órbita ${orbita.nombre}`}
                  reproduciendo={animadas && !reducido}
                />
              </div>
              <div className={estilos.pie}>
                <h2>{orbita.nombre}</h2>
                <span>{orbita.anio}</span>
                <p>{orbita.resumen}</p>
                <span>Duración {numero(orbita.periodo, 1)}</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      <p className={estilos.salida}>
        Cinco de las seis salen de la misma línea de salida y solo cambian dos números.{" "}
        <Link href="/buscar">Busca tú otras en el mapa</Link>.
      </p>
    </div>
  );
}
