import type { Vector } from "./integrador.ts";
import {
  derivadaTresCuerpos,
  distanciaEstados,
  estadoDesdeVelocidad,
  simularTresCuerpos,
} from "./tresCuerpos.ts";

export interface Candidata {
  vx: number;
  vy: number;
  periodo: number;
  /** Cuánto falta para que el sistema vuelva exactamente a su arranque. */
  error: number;
}

/** Por debajo de este error de cierre la órbita se da por periódica. */
export const UMBRAL_PERIODICA = 1e-7;
const DURACION_BUSQUEDA = 20;

/** Lanza la configuración y busca el momento en que más se parece a su arranque. */
export function mejorRetorno(
  vx: number,
  vy: number,
  tolerancia = 1e-8,
  maxPasos = 20_000,
): Candidata {
  const inicial = estadoDesdeVelocidad(vx, vy);
  const { estados, dt } = simularTresCuerpos(inicial, DURACION_BUSQUEDA, {
    muestras: 1000,
    tolerancia,
    maxPasos,
  });
  let mejor: Candidata = { vx, vy, periodo: DURACION_BUSQUEDA, error: Infinity };
  // Al principio todo está cerca del arranque: hay que esperar a que se aleje.
  let haSalido = false;
  for (let i = 1; i < estados.length; i++) {
    const error = distanciaEstados(estados[i], inicial);
    if (!haSalido) haSalido = error > 1;
    else if (error < mejor.error) mejor = { vx, vy, periodo: i * dt, error };
  }
  return mejor;
}

/**
 * Ajusta (vx, vy, T) para que el estado final coincida con el inicial.
 * Levenberg-Marquardt: 12 ecuaciones y 3 incógnitas, con derivadas numéricas
 * para las velocidades y exacta para el periodo.
 */
export function refinar(partida: Candidata, tolerancia = 1e-11, iteraciones = 40): Candidata {
  const final = (vx: number, vy: number, periodo: number): Vector | null => {
    const tray = simularTresCuerpos(estadoDesdeVelocidad(vx, vy), periodo, {
      muestras: 1,
      tolerancia,
      maxPasos: 50_000,
    });
    return tray.completa ? tray.estados[1] : null;
  };
  const residuo = (vx: number, vy: number, y: Vector) => {
    const inicial = estadoDesdeVelocidad(vx, vy);
    return inicial.map((valor, i) => y[i] - valor);
  };
  const norma = (r: number[]) => Math.hypot(...r);

  let { vx, vy, periodo } = partida;
  let y = final(vx, vy, periodo);
  if (!y) return partida;
  let r = residuo(vx, vy, y);
  let error = norma(r);
  let lambda = 1e-3;
  const paso = 1e-6;
  const velocidadFinal = new Float64Array(12);

  for (let i = 0; i < iteraciones && error > tolerancia; i++) {
    const enX = final(vx + paso, vy, periodo);
    const enY = final(vx, vy + paso, periodo);
    if (!enX || !enY) break;
    const rx = residuo(vx + paso, vy, enX);
    const ry = residuo(vx, vy + paso, enY);
    derivadaTresCuerpos(y, velocidadFinal);
    const jacobiano = r.map((ri, j) => [
      (rx[j] - ri) / paso,
      (ry[j] - ri) / paso,
      velocidadFinal[j],
    ]);

    let mejora = false;
    for (let intento = 0; intento < 12 && !mejora; intento++) {
      const delta = resolverNormal(jacobiano, r, lambda);
      const nuevo = { vx: vx + delta[0], vy: vy + delta[1], periodo: periodo + delta[2] };
      const yNuevo = nuevo.periodo > 0.5 ? final(nuevo.vx, nuevo.vy, nuevo.periodo) : null;
      const rNuevo = yNuevo && residuo(nuevo.vx, nuevo.vy, yNuevo);
      if (yNuevo && rNuevo && norma(rNuevo) < error) {
        ({ vx, vy, periodo } = nuevo);
        y = yNuevo;
        r = rNuevo;
        error = norma(r);
        lambda = Math.max(lambda / 10, 1e-14);
        mejora = true;
      } else {
        lambda *= 10;
      }
    }
    if (!mejora) break;
  }
  return { vx, vy, periodo, error };
}

/** Resuelve (JᵀJ + λ·diag) δ = -Jᵀr por la regla de Cramer (3 × 3). */
function resolverNormal(j: number[][], r: number[], lambda: number): [number, number, number] {
  const m = [0, 1, 2].map((a) =>
    [0, 1, 2].map((b) => j.reduce((suma, fila) => suma + fila[a] * fila[b], 0)),
  );
  for (let a = 0; a < 3; a++) m[a][a] *= 1 + lambda;
  const g = [0, 1, 2].map((a) => -j.reduce((suma, fila, i) => suma + fila[a] * r[i], 0));
  const det = (q: number[][]) =>
    q[0][0] * (q[1][1] * q[2][2] - q[1][2] * q[2][1]) -
    q[0][1] * (q[1][0] * q[2][2] - q[1][2] * q[2][0]) +
    q[0][2] * (q[1][0] * q[2][1] - q[1][1] * q[2][0]);
  const d = det(m);
  const columna = (c: number) => det(m.map((fila, a) => fila.map((v, b) => (b === c ? g[a] : v)))) / d;
  return [columna(0), columna(1), columna(2)];
}
