import { integrar } from "./integrador.ts";

/** El cañón de Newton: kilómetros y segundos, con la Tierra real y sin atmósfera. */
export const TIERRA = { mu: 398_600.4418, radio: 6371 } as const;
export const ALTURA_CANON = 1000;
export const VELOCIDAD = { min: 0, max: 12, paso: 0.1 } as const;

const DURACION_MAXIMA = 45_000;
const R0 = TIERRA.radio + ALTURA_CANON;
export const VELOCIDAD_CIRCULAR = Math.sqrt(TIERRA.mu / R0);
export const VELOCIDAD_ESCAPE = Math.SQRT2 * VELOCIDAD_CIRCULAR;

export type Desenlace = "cae" | "orbita" | "escapa";

export interface Disparo {
  velocidad: number;
  desenlace: Desenlace;
  /** Puntos en km con la Tierra en (0,0), a intervalos iguales de tiempo. */
  puntos: { x: number; y: number }[];
  /** `true` si el trazado llega a dar la vuelta entera. */
  cierra: boolean;
  /** Segundos que representa el trazado completo. */
  duracion: number;
  /** Kilómetros de superficie recorridos al caer; null si no cae. */
  alcance: number | null;
  /** Altura máxima sobre la superficie; null si no vuelve. */
  alturaMaxima: number | null;
}

export function simularDisparo(velocidad: number): Disparo {
  const energia = velocidad ** 2 / 2 - TIERRA.mu / R0;
  const escapa = energia >= 0;
  const semieje = escapa ? Infinity : -TIERRA.mu / (2 * energia);
  // El cañón dispara en horizontal, así que está en un extremo del eje mayor.
  const otroExtremo = 2 * semieje - R0;
  const desenlace: Desenlace = escapa ? "escapa" : otroExtremo <= TIERRA.radio ? "cae" : "orbita";

  const periodo = 2 * Math.PI * Math.sqrt(semieje ** 3 / TIERRA.mu);
  // Cerca de la velocidad de escape el periodo se va a días: se traza solo el principio.
  const duracion = escapa ? 20_000 : Math.min(periodo, DURACION_MAXIMA);
  const { estados, dt } = integrar(
    (y, d) => {
      const r = Math.hypot(y[0], y[1]);
      const a = -TIERRA.mu / r ** 3;
      d[0] = y[2];
      d[1] = y[3];
      d[2] = a * y[0];
      d[3] = a * y[1];
    },
    [0, R0, velocidad, 0],
    duracion,
    { muestras: 1200, tolerancia: 1e-8, maxPasos: 20_000 },
  );

  const puntos = estados.map(([x, y]) => ({ x, y }));
  let alcance: number | null = null;
  if (desenlace === "cae") {
    const choque = puntos.findIndex(({ x, y }) => Math.hypot(x, y) <= TIERRA.radio);
    if (choque > 0) {
      // Se interpola hasta la superficie para que la bala no se hunda en ella.
      const a = puntos[choque - 1];
      const b = puntos[choque];
      const ra = Math.hypot(a.x, a.y);
      const s = (ra - TIERRA.radio) / (ra - Math.hypot(b.x, b.y));
      const impacto = { x: a.x + s * (b.x - a.x), y: a.y + s * (b.y - a.y) };
      puntos.splice(choque, Infinity, impacto);
      const angulo = Math.atan2(impacto.x, impacto.y);
      alcance = TIERRA.radio * (angulo < 0 ? angulo + 2 * Math.PI : angulo);
    }
  }
  return {
    velocidad,
    desenlace,
    puntos,
    cierra: desenlace === "orbita" && duracion === periodo,
    duracion: (puntos.length - 1) * dt,
    alcance,
    alturaMaxima: escapa ? null : Math.max(R0, otroExtremo) - TIERRA.radio,
  };
}
