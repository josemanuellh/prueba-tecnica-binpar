"use client";

import Link from "next/link";
import { useCallback, useDeferredValue, useMemo, useRef, useState } from "react";
import { BotonCopiar } from "@/components/comunes/BotonCopiar";
import { Deslizador } from "@/components/comunes/Deslizador";
import { useMovimientoReducido } from "@/components/comunes/useMovimientoReducido";
import { numero } from "@/lib/formato";
import { buscarOrbita } from "@/lib/orbitas/catalogo";
import { probarEmpujon, trayectoriaDe, VUELTAS_CON_EMPUJON } from "@/lib/orbitas/trayectorias";
import { LienzoOrbita } from "./LienzoOrbita";
import estilos from "./DetalleOrbita.module.css";

interface Vecina {
  slug: string;
  nombre: string;
}
interface Props {
  slug: string;
  datos: { nombre: string; valor: string }[];
  anterior: Vecina;
  siguiente: Vecina;
}

const RITMOS = [0.25, 0.5, 1, 2] as const;

export function DetalleOrbita({ slug, datos, anterior, siguiente }: Props) {
  const orbita = buscarOrbita(slug)!;
  const reducido = useMovimientoReducido();
  const [pausa, setPausa] = useState<boolean | null>(null);
  const [ritmo, setRitmo] = useState<number>(1);
  const [recorrido, setRecorrido] = useState(true);
  const [empujon, setEmpujon] = useState(0);
  // Integrar doce vueltas tarda unas decenas de milisegundos: el control no debe esperarlas.
  const empujonAplicado = useDeferredValue(empujon);

  const reloj = useRef(0);
  const barra = useRef<HTMLInputElement>(null);
  const vuelta = useRef<HTMLSpanElement>(null);

  const reproduciendo = pausa === null ? !reducido : !pausa;
  const limpia = trayectoriaDe(orbita);
  const { trayectoria, rotaEnVuelta } = useMemo(
    () =>
      empujonAplicado === 0
        ? { trayectoria: limpia, rotaEnVuelta: null }
        : probarEmpujon(orbita, empujonAplicado / 100),
    [orbita, limpia, empujonAplicado],
  );
  const duracion = (trayectoria.estados.length - 1) * trayectoria.dt;
  const alterada = empujonAplicado !== 0;

  const alPintar = useCallback(
    (tiempo: number) => {
      if (barra.current) barra.current.value = String((tiempo / duracion) * 1000);
      if (vuelta.current) {
        vuelta.current.textContent = alterada
          ? `Vuelta ${Math.floor(tiempo / orbita.periodo) + 1} de ${VUELTAS_CON_EMPUJON}`
          : `${numero((tiempo / duracion) * 100, 0)} % de la vuelta`;
      }
    },
    [duracion, alterada, orbita.periodo],
  );

  function empezarCon(valor: number) {
    reloj.current = 0;
    setEmpujon(valor);
  }

  return (
    <div className={estilos.pagina}>
      <nav className={estilos.migas} aria-label="Navegación de la órbita">
        <Link href="/galeria" scroll={false}>Volver a la galería</Link>
        <BotonCopiar />
      </nav>

      <div className={estilos.visor}>
        <div className={estilos.placa}>
          <LienzoOrbita
            trayectoria={trayectoria}
            referencia={limpia}
            descripcion={`Simulación de ${orbita.nombre}. ${orbita.resumen}`}
            reproduciendo={reproduciendo}
            ritmo={ritmo}
            recorrido={recorrido && !alterada}
            enBucle={!alterada}
            seguir={alterada}
            numerados
            reloj={reloj}
            onFotograma={alPintar}
          />
        </div>
        <div className={estilos.tiempo}>
          <button type="button" className="boton" data-principal onClick={() => setPausa(reproduciendo)}>
            {reproduciendo ? "Pausar" : "Reproducir"}
          </button>
          <input
            ref={barra}
            type="range"
            min={0}
            max={1000}
            step={1}
            defaultValue={0}
            aria-label="Momento de la órbita"
            onChange={(e) => {
              setPausa(true);
              reloj.current = (e.target.valueAsNumber / 1000) * duracion;
            }}
          />
          <span ref={vuelta} className={estilos.vuelta} />
        </div>
        <div className={estilos.controles}>
          <fieldset className={estilos.ritmos}>
            <legend>Velocidad</legend>
            {RITMOS.map((r) => (
              <label key={r}>
                <input type="radio" name="ritmo" checked={ritmo === r} onChange={() => setRitmo(r)} />×{numero(r)}
              </label>
            ))}
          </fieldset>
          <label className={estilos.casilla}>
            <input type="checkbox" checked={recorrido} disabled={alterada} onChange={(e) => setRecorrido(e.target.checked)} />
            Ver el recorrido completo
          </label>
          <button type="button" className="boton" onClick={() => { reloj.current = 0; }}>Volver al inicio</button>
        </div>
      </div>

      <div className={estilos.texto}>
        <h1>{orbita.nombre}</h1>
        <p>{orbita.descripcion}</p>

        <section className={estilos.empujon}>
          <h2>¿Y si le das un empujón?</h2>
          <Deslizador
            etiqueta="Velocidad extra del cuerpo 1"
            valor={empujon}
            min={0}
            max={5}
            paso={0.1}
            texto={`${numero(empujon, 1)} %`}
            onCambio={empezarCon}
          />
          <p aria-live="polite">
            {!alterada
              ? "Cambia muy poco el arranque y comprueba si la figura aguanta."
              : rotaEnVuelta === null
                ? `Aguanta: en ${VUELTAS_CON_EMPUJON} vueltas ningún cuerpo se sale de la figura.`
                : `No aguanta: se deshace en la vuelta ${rotaEnVuelta}.`}
          </p>
          {empujon > 0 && (
            <button type="button" className="boton" onClick={() => empezarCon(0)}>Quitar el empujón</button>
          )}
        </section>
      </div>

      <section className={estilos.datos}>
        <h2>Ficha</h2>
        <dl>
          {datos.map(({ nombre, valor }) => (
            <div key={nombre}>
              <dt>{nombre}</dt>
              <dd>{valor}</dd>
            </div>
          ))}
          <div>
            <dt>Fuente</dt>
            <dd><a href={orbita.fuente.url}>{orbita.fuente.texto}</a></dd>
          </div>
        </dl>
        <p>Tres masas de valor 1 y G = 1. Las cifras no llevan unidades: la forma vale a cualquier escala.</p>
      </section>

      <nav className={estilos.vecinas} aria-label="Otras órbitas">
        <Link href={`/galeria/${anterior.slug}`} rel="prev">Anterior: {anterior.nombre}</Link>
        <Link href={`/galeria/${siguiente.slug}`} rel="next">Siguiente: {siguiente.nombre}</Link>
      </nav>
    </div>
  );
}
