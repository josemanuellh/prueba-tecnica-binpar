import { useEffect, useMemo, useRef } from "react";
import { useMovimientoReducido } from "@/components/comunes/useMovimientoReducido";
import { Deslizador } from "@/components/comunes/Deslizador";
import { ALTURA_CANON, simularDisparo, TIERRA, VELOCIDAD, type Disparo } from "@/lib/fisica/canon";
import { numero } from "@/lib/formato";
import type { AccionRecorrido, EstadoRecorrido } from "@/lib/recorrido/estado";
import estilos from "./Laboratorio.module.css";

interface Props {
  velocidad: number;
  disparos: EstadoRecorrido["disparos"];
  despachar: (accion: AccionRecorrido) => void;
}

const ENCUADRE_MINIMO = 9_600;
const ENCUADRE_MAXIMO = 42_000;

function describir({ velocidad, desenlace, alcance, alturaMaxima, cierra }: Disparo): string {
  const v = `A ${numero(velocidad, 1)} km/s`;
  if (desenlace === "escapa") return `${v} escapa: la Tierra la frena, pero ya no consigue traerla de vuelta.`;
  if (desenlace === "orbita") {
    const lejos = `Se aleja hasta ${numero(alturaMaxima ?? 0, 0)} km de altura`;
    return cierra
      ? `${v} entra en órbita: sigue cayendo, pero el suelo se curva a la vez. ${lejos}.`
      : `${v} entra en una órbita enorme. ${lejos} y tardará mucho en volver.`;
  }
  if (velocidad === 0) return "Sin velocidad cae a plomo, al pie del cañón.";
  return `${v} cae a ${numero(alcance ?? 0, 0)} km de aquí. ¿Y si sale más rápido?`;
}

export function Canon({ velocidad, disparos, despachar }: Props) {
  const trazados = useMemo(
    () => disparos.map(({ id, velocidad: v }) => ({ id, disparo: simularDisparo(v) })),
    [disparos],
  );
  const ultimo = trazados.at(-1);

  const lejania = ultimo ? Math.max(...ultimo.disparo.puntos.map(({ x, y }) => Math.hypot(x, y))) : 0;
  const encuadre = Math.min(Math.max(lejania * 1.12, ENCUADRE_MINIMO), ENCUADRE_MAXIMO);

  return (
    <div className={estilos.laboratorio} id="canon">
      <svg
        className={estilos.escena}
        viewBox="-150 -100 300 200"
        role="img"
        aria-label={`Cañón sobre la Tierra. ${ultimo ? describir(ultimo.disparo) : "Todavía no has disparado."}`}
      >
        <g className={estilos.zoom} style={{ transform: `scale(${100 / encuadre})` }}>
          <circle r={TIERRA.radio} className={estilos.tierra} />
          <path
            d={`M-420 ${-TIERRA.radio + 60} L-60 ${-TIERRA.radio - ALTURA_CANON} H60 L420 ${-TIERRA.radio + 60}Z`}
            className={estilos.tierra}
          />
          <path d={`M-150 ${-TIERRA.radio - ALTURA_CANON}h620`} className={estilos.canon} />
          {trazados.slice(0, -1).map(({ id, disparo }) => (
            <polyline key={id} className={estilos.rastroViejo} points={aPuntos(disparo).join("")} />
          ))}
          {ultimo && <Bala key={ultimo.id} disparo={ultimo.disparo} />}
        </g>
      </svg>
      <form
        className={estilos.controles}
        onSubmit={(e) => {
          e.preventDefault();
          despachar({ tipo: "experimentar", experimento: { tipo: "disparo", velocidad } });
        }}
      >
        <Deslizador
          etiqueta="Velocidad de salida"
          valor={velocidad}
          {...VELOCIDAD}
          texto={`${numero(velocidad, 1)} km/s`}
          onCambio={(v) => despachar({ tipo: "apuntar", velocidad: v })}
        />
        <button className="boton" data-principal>Disparar</button>
      </form>
      <p className={estilos.resultado} aria-live="polite">
        {ultimo ? describir(ultimo.disparo) : "Un avión comercial vuela a 0,25 km/s. Aquí puedes llegar a 12."}
      </p>
    </div>
  );
}

/** El eje vertical del SVG crece hacia abajo. */
function aPuntos({ puntos }: Disparo): string[] {
  return puntos.map(({ x, y }) => `${x.toFixed(0)},${(-y).toFixed(0)} `);
}

/** La bala en vuelo, dejando su rastro. Mueve el SVG sin pasar por React. */
function Bala({ disparo }: { disparo: Disparo }) {
  const rastro = useRef<SVGPolylineElement>(null);
  const bala = useRef<SVGPathElement>(null);
  const reducido = useMovimientoReducido();

  useEffect(() => {
    const trozos = aPuntos(disparo);
    const texto = trozos.join("");
    // Hasta qué carácter llega el rastro en cada punto: evita rehacer el texto en cada fotograma.
    let largo = 0;
    const cortes = trozos.map((t) => (largo += t.length));
    const total = trozos.length - 1;

    const pintar = (indice: number, completo: boolean) => {
      const i = Math.min(Math.floor(indice), total);
      const a = disparo.puntos[i];
      const b = disparo.puntos[Math.min(i + 1, total)];
      const s = Math.min(indice, total) - i;
      bala.current?.setAttribute("transform", `translate(${a.x + s * (b.x - a.x)} ${-(a.y + s * (b.y - a.y))})`);
      rastro.current?.setAttribute("points", texto.slice(0, completo ? largo : cortes[i]));
    };

    if (reducido) {
      pintar(total, true);
      return;
    }
    // Quince minutos de vuelo por segundo, acelerando las órbitas muy largas.
    const segundos = Math.min(disparo.duracion / 900, 14);
    const inicio = performance.now();
    let peticion = requestAnimationFrame(function fotograma(ahora) {
      const vueltas = Math.max(0, (ahora - inicio) / 1000 / segundos);
      if (vueltas >= 1 && !disparo.cierra) {
        pintar(total, true);
        return;
      }
      pintar((vueltas % 1) * total, vueltas >= 1);
      peticion = requestAnimationFrame(fotograma);
    });
    return () => cancelAnimationFrame(peticion);
  }, [disparo, reducido]);

  return (
    <>
      <polyline ref={rastro} className={estilos.rastro} />
      <path ref={bala} d="M0 0h.01" className={estilos.bala} />
    </>
  );
}
