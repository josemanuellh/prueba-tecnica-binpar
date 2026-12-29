import { integrar, type OpcionesIntegracion, type Trayectoria, type Vector } from "./integrador.ts";

/**
 * Tres cuerpos de masa 1 en el plano, con G = 1.
 * El estado son 12 números: x1 y1 x2 y2 x3 y3 vx1 vy1 vx2 vy2 vx3 vy3.
 */
export const CUERPOS = [0, 1, 2] as const;

export function derivadaTresCuerpos(y: Vector, salida: Vector): void {
  for (let i = 0; i < 6; i++) {
    salida[i] = y[i + 6];
    salida[i + 6] = 0;
  }
  for (let a = 0; a < 3; a++) {
    for (let b = a + 1; b < 3; b++) {
      const dx = y[2 * b] - y[2 * a];
      const dy = y[2 * b + 1] - y[2 * a + 1];
      const r2 = dx * dx + dy * dy;
      const inv = 1 / (r2 * Math.sqrt(r2));
      // Tercera ley: el mismo tirón, en sentidos opuestos.
      salida[6 + 2 * a] += dx * inv;
      salida[7 + 2 * a] += dy * inv;
      salida[6 + 2 * b] -= dx * inv;
      salida[7 + 2 * b] -= dy * inv;
    }
  }
}

export function energia(y: ArrayLike<number>): number {
  let total = 0;
  for (let i = 6; i < 12; i++) total += 0.5 * y[i] * y[i];
  for (let a = 0; a < 3; a++) {
    for (let b = a + 1; b < 3; b++) {
      total -= 1 / Math.hypot(y[2 * b] - y[2 * a], y[2 * b + 1] - y[2 * a + 1]);
    }
  }
  return total;
}

/** Distancia entre dos estados, contando posiciones y velocidades. */
export function distanciaEstados(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let suma = 0;
  for (let i = 0; i < 12; i++) suma += (a[i] - b[i]) ** 2;
  return Math.sqrt(suma);
}

/**
 * Cuerpos 1 y 2 en (-1,0) y (1,0) con la misma velocidad; el 3 en el centro con
 * la opuesta doblada. El momento lineal y el angular son cero, así que dos
 * números bastan para describir el arranque. Cinco de las seis órbitas de la
 * galería son puntos de este plano.
 */
export function estadoDesdeVelocidad(vx: number, vy: number): number[] {
  return [-1, 0, 1, 0, 0, 0, vx, vy, vx, vy, -2 * vx, -2 * vy];
}

export function simularTresCuerpos(
  inicial: ArrayLike<number>,
  duracion: number,
  opciones: OpcionesIntegracion,
): Trayectoria {
  return integrar(derivadaTresCuerpos, inicial, duracion, opciones);
}

/**
 * Acelera el cuerpo 1 una fracción (0.01 = 1 %) y reparte lo contrario entre los
 * otros dos, para que el conjunto no salga a la deriva.
 */
export function empujar(inicial: ArrayLike<number>, fraccion: number): number[] {
  const y = Array.from(inicial);
  for (const eje of [0, 1]) {
    const extra = y[6 + eje] * fraccion;
    y[6 + eje] += extra;
    y[8 + eje] -= extra / 2;
    y[10 + eje] -= extra / 2;
  }
  return y;
}

/** Posiciones en un instante cualquiera, interpolando entre muestras. */
export function posicionesEn(tray: Trayectoria, t: number, salida: Float64Array): void {
  const { estados, dt } = tray;
  const ultimo = estados.length - 1;
  const indice = Math.min(Math.max(t / dt, 0), ultimo);
  const i = Math.min(Math.floor(indice), Math.max(ultimo - 1, 0));
  const s = indice - i;
  const a = estados[i];
  const b = estados[Math.min(i + 1, ultimo)];
  // Hermite cúbico: ya tenemos las velocidades, así que la curva sale suave gratis.
  const h00 = (1 + 2 * s) * (1 - s) ** 2;
  const h10 = s * (1 - s) ** 2 * dt;
  const h01 = s * s * (3 - 2 * s);
  const h11 = s * s * (s - 1) * dt;
  for (let j = 0; j < 6; j++) {
    salida[j] = h00 * a[j] + h10 * a[j + 6] + h01 * b[j] + h11 * b[j + 6];
  }
}
