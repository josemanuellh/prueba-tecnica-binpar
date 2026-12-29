import { useEffect, useRef, type PointerEvent } from "react";
import { ORBITAS } from "@/lib/orbitas/catalogo";
import { MAPA } from "@/lib/orbitas/mapa";
import estilos from "./Buscador.module.css";

interface Props {
  vx: number;
  vy: number;
  onElegir: (vx: number, vy: number) => void;
}

const CLARO = [245, 247, 246] as const;
const OSCURO = [20, 24, 27] as const;
/** Lagrange no sale en el mapa: parte de un triángulo, no de una línea recta. */
const MARCAS = ORBITAS.filter(({ slug }) => slug !== "lagrange").map(({ slug, nombre, inicial }) => ({
  slug,
  nombre,
  vx: inicial[6],
  vy: inicial[7],
}));
const porcentaje = (v: number) => `${(v / MAPA.maximo) * 100}%`;

/** El clic es un atajo: con teclado se usan los dos deslizadores de debajo. */
export function MapaOrbitas({ vx, vy, onElegir }: Props) {
  const lienzo = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const control = new AbortController();
    fetch(MAPA.url, { signal: control.signal })
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`Mapa: ${r.status}`))))
      .then((buffer) => {
        const ctx = lienzo.current?.getContext("2d");
        if (!ctx) return;
        const celdas = new Uint8Array(buffer);
        const { lado } = MAPA;
        const imagen = ctx.createImageData(lado, lado);
        for (let fila = 0; fila < lado; fila++) {
          for (let columna = 0; columna < lado; columna++) {
            const intensidad = celdas[fila * lado + columna] / 255;
            // La fila 0 es vy = 0 y va abajo.
            const p = ((lado - 1 - fila) * lado + columna) * 4;
            for (let c = 0; c < 3; c++) imagen.data[p + c] = CLARO[c] + intensidad * (OSCURO[c] - CLARO[c]);
            imagen.data[p + 3] = 255;
          }
        }
        ctx.putImageData(imagen, 0, 0);
      })
      // Sin mapa se puede seguir con los deslizadores, así que no se interrumpe nada.
      .catch((error: unknown) => {
        if (!control.signal.aborted) console.error(error);
      });
    return () => control.abort();
  }, []);

  function elegir(e: PointerEvent<HTMLDivElement>) {
    const caja = e.currentTarget.getBoundingClientRect();
    const fraccion = (valor: number) => Math.min(Math.max(valor, 0), 1) * MAPA.maximo;
    const redondear = (valor: number) => Number(valor.toFixed(4));
    onElegir(
      redondear(fraccion((e.clientX - caja.left) / caja.width)),
      redondear(fraccion(1 - (e.clientY - caja.top) / caja.height)),
    );
  }

  return (
    <div className={estilos.plano} onPointerDown={elegir}>
      <canvas ref={lienzo} width={MAPA.lado} height={MAPA.lado} aria-hidden="true" />
      {MARCAS.map((m) => (
        <button
          key={m.slug}
          type="button"
          className={estilos.marca}
          style={{ left: porcentaje(m.vx), bottom: porcentaje(m.vy) }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => onElegir(Number(m.vx.toFixed(4)), Number(m.vy.toFixed(4)))}
        >
          {m.nombre}
        </button>
      ))}
      <span className={estilos.mira} style={{ left: porcentaje(vx), bottom: porcentaje(vy) }} aria-hidden="true" />
    </div>
  );
}
