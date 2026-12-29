"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { BotonCopiar } from "@/components/comunes/BotonCopiar";
import { Deslizador } from "@/components/comunes/Deslizador";
import { useMovimientoReducido } from "@/components/comunes/useMovimientoReducido";
import { mejorRetorno, UMBRAL_PERIODICA, type Candidata } from "@/lib/fisica/busqueda";
import { distanciaEstados, estadoDesdeVelocidad, simularTresCuerpos } from "@/lib/fisica/tresCuerpos";
import { numero } from "@/lib/formato";
import { ORBITAS } from "@/lib/orbitas/catalogo";
import { MAPA } from "@/lib/orbitas/mapa";
import { LienzoOrbita } from "./LienzoOrbita";
import { MapaOrbitas } from "./MapaOrbitas";
import estilos from "./Buscador.module.css";

interface Arranque {
  vx: number;
  vy: number;
  /** Periodo, solo si el arranque ya está afinado. */
  T?: number;
}

type Afinado = "listo" | "trabajando" | "fallido";

const EJEMPLO: Arranque = { vx: 0.392, vy: 0.1 };

function errorDeCierre({ vx, vy, T }: Arranque): number {
  if (T === undefined) return Infinity;
  const inicial = estadoDesdeVelocidad(vx, vy);
  const { estados, completa } = simularTresCuerpos(inicial, T, { muestras: 1, tolerancia: 1e-11 });
  return completa ? distanciaEstados(estados[1], inicial) : Infinity;
}

function yaConocida({ vx, vy, T }: Arranque) {
  return ORBITAS.find(
    ({ inicial, periodo }) =>
      distanciaEstados(inicial, estadoDesdeVelocidad(vx, vy)) < 1e-3 && T !== undefined && Math.abs(periodo - T) < 1e-2,
  );
}

export function Buscador({ inicial }: { inicial?: Arranque }) {
  const reducido = useMovimientoReducido();
  const [arranque, setArranque] = useState<Arranque>(inicial ?? EJEMPLO);
  const [afinado, setAfinado] = useState<Afinado>("listo");
  const [pausa, setPausa] = useState<boolean | null>(null);
  const trabajador = useRef<Worker | null>(null);
  const reloj = useRef(0);
  const aplicado = useDeferredValue(arranque);
  const reproduciendo = pausa === null ? !reducido : !pausa;

  // El periodo puede venir de un enlace: se comprueba siempre, no se da por bueno.
  const periodica = useMemo(() => errorDeCierre(aplicado) < UMBRAL_PERIODICA, [aplicado]);
  const retorno = useMemo(() => mejorRetorno(aplicado.vx, aplicado.vy), [aplicado.vx, aplicado.vy]);
  const trayectoria = useMemo(
    () =>
      simularTresCuerpos(
        estadoDesdeVelocidad(aplicado.vx, aplicado.vy),
        periodica && aplicado.T ? aplicado.T : 20,
        { muestras: 2000, tolerancia: 1e-10, maxPasos: 40_000 },
      ),
    [aplicado, periodica],
  );
  const conocida = periodica ? yaConocida(aplicado) : undefined;
  // Sin un acercamiento mínimo al arranque no hay desde dónde afinar.
  const afinable = Number.isFinite(retorno.error);

  useEffect(() => () => trabajador.current?.terminate(), []);

  function elegir(nuevo: Arranque) {
    trabajador.current?.terminate();
    setAfinado("listo");
    setArranque(nuevo);
    reloj.current = 0;
    const consulta = new URLSearchParams({ vx: String(nuevo.vx), vy: String(nuevo.vy) });
    if (nuevo.T) consulta.set("T", String(nuevo.T));
    window.history.replaceState(null, "", `?${consulta}`);
  }

  function afinar() {
    setAfinado("trabajando");
    const worker = new Worker(new URL("./afinar.worker.ts", import.meta.url), { type: "module" });
    trabajador.current = worker;
    worker.onmessage = ({ data }: MessageEvent<Candidata>) => {
      const dentro = [data.vx, data.vy].every((v) => v >= 0 && v <= MAPA.maximo);
      if (data.error < UMBRAL_PERIODICA && dentro) elegir({ vx: data.vx, vy: data.vy, T: data.periodo });
      else setAfinado("fallido");
      worker.terminate();
    };
    worker.onerror = () => setAfinado("fallido");
    worker.postMessage(retorno);
  }

  return (
    <div className={estilos.pagina}>
      <header className={estilos.cabecera}>
        <h1>Busca tu propia órbita</h1>
        <p>
          Todos los cuerpos salen de la misma línea recta; tú eliges la velocidad. Cuanto más oscuro es un punto del
          mapa, más cerca pasa el sistema de repetirse. Elige una mancha y afínala hasta que cierre.
        </p>
      </header>

      <section className={estilos.mapa} aria-label="Elegir el arranque">
        <MapaOrbitas vx={arranque.vx} vy={arranque.vy} onElegir={(vx, vy) => elegir({ vx, vy })} />
        <div className={estilos.controles}>
          <Deslizador etiqueta="Velocidad horizontal" valor={arranque.vx} min={0} max={MAPA.maximo} paso={0.002} texto={numero(arranque.vx, 3)} onCambio={(vx) => elegir({ vx, vy: arranque.vy })} />
          <Deslizador etiqueta="Velocidad vertical" valor={arranque.vy} min={0} max={MAPA.maximo} paso={0.002} texto={numero(arranque.vy, 3)} onCambio={(vy) => elegir({ vx: arranque.vx, vy })} />
        </div>
      </section>

      <section className={estilos.resultado} aria-label="Resultado">
        <div className={estilos.placa}>
          <LienzoOrbita
            trayectoria={trayectoria}
            descripcion="Simulación del arranque elegido"
            reproduciendo={reproduciendo}
            enBucle={periodica}
            numerados
            reloj={reloj}
          />
        </div>
        <div className={estilos.informe}>
          <div aria-live="polite">
            {periodica ? (
              <>
                <h2>Se repite cada {numero(arranque.T ?? 0, 4)}</h2>
                <p>
                  {conocida ? (
                    <>Es <Link href={`/galeria/${conocida.slug}`}>{conocida.nombre}</Link>, una de las seis de la galería.</>
                  ) : (
                    "No es ninguna de las seis de la galería. Copia el enlace para compartirla."
                  )}
                </p>
              </>
            ) : (
              <>
                <h2>{afinado === "trabajando" ? "Afinando…" : "Todavía no se repite"}</h2>
                <p>
                  {afinado === "fallido"
                    ? "Desde aquí no ha cerrado. Prueba con otra mancha oscura; solo una parte esconde una órbita."
                    : afinable
                      ? `Lo más cerca que pasa de su arranque es a ${numero(retorno.error, 3)}. Para repetirse tiene que ser cero.`
                      : "Los cuerpos chocan o se dispersan antes de acercarse a su arranque. Prueba en una zona más oscura."}
                </p>
              </>
            )}
          </div>
          <div className={estilos.acciones}>
            {!periodica && (
              <button type="button" className="boton" data-principal disabled={!afinable || afinado === "trabajando"} onClick={afinar}>
                Afinar hasta que cierre
              </button>
            )}
            <button type="button" className="boton" onClick={() => setPausa(reproduciendo)}>{reproduciendo ? "Pausar" : "Reproducir"}</button>
            {periodica && <BotonCopiar />}
          </div>
        </div>
      </section>
    </div>
  );
}
