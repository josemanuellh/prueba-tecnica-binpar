/**
 * Integrador de Dormand-Prince 5(4) con paso adaptativo.
 *
 * Los encuentros cercanos entre cuerpos exigen pasos diminutos y el resto de la
 * órbita no: un paso fijo obligaría a pagar siempre el peor caso.
 */

export type Vector = Float64Array;
/** Escribe en `salida` la derivada del estado `y`. Sin tiempo: aquí todo es autónomo. */
export type Derivada = (y: Vector, salida: Vector) => void;

export interface OpcionesIntegracion {
  /** Número de intervalos iguales en los que se guarda el estado. */
  muestras: number;
  tolerancia?: number;
  /** Tope de pasos: corta las trayectorias que acaban en colisión. */
  maxPasos?: number;
}

export interface Trayectoria {
  /** Estados consecutivos separados por `dt`; el primero es el inicial. */
  estados: Vector[];
  dt: number;
  /** `false` si se agotaron los pasos antes de llegar al final. */
  completa: boolean;
}

const A: readonly (readonly number[])[] = [
  [1 / 5],
  [3 / 40, 9 / 40],
  [44 / 45, -56 / 15, 32 / 9],
  [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729],
  [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656],
  [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84],
];
/** Diferencia entre las soluciones de orden 5 y 4: la estimación del error. */
const E = [71 / 57600, 0, -71 / 16695, 71 / 1920, -17253 / 339200, 22 / 525, -1 / 40];

export function integrar(
  derivada: Derivada,
  inicial: ArrayLike<number>,
  duracion: number,
  { muestras, tolerancia = 1e-10, maxPasos = 200_000 }: OpcionesIntegracion,
): Trayectoria {
  const n = inicial.length;
  const dt = duracion / muestras;
  let y = Float64Array.from(inicial);
  let siguiente = new Float64Array(n);
  const k = Array.from({ length: 7 }, () => new Float64Array(n));
  const estados: Vector[] = [y.slice()];

  derivada(y, k[0]);
  let t = 0;
  let h = Math.min(dt, 1e-3 * duracion);
  let pasos = 0;

  for (let m = 1; m <= muestras; m++) {
    const objetivo = m * dt;
    while (t < objetivo) {
      if (++pasos > maxPasos) return { estados, dt, completa: false };

      // Se recorta el paso para caer justo en la muestra, sin olvidar el paso natural.
      const restante = objetivo - t;
      const ultimo = h >= restante;
      const paso = ultimo ? restante : h;

      for (let etapa = 0; etapa < 6; etapa++) {
        const fila = A[etapa];
        for (let i = 0; i < n; i++) {
          let suma = 0;
          for (let j = 0; j <= etapa; j++) suma += fila[j] * k[j][i];
          siguiente[i] = y[i] + paso * suma;
        }
        derivada(siguiente, k[etapa + 1]);
      }

      let error = 0;
      for (let i = 0; i < n; i++) {
        let suma = 0;
        for (let j = 0; j < 7; j++) suma += E[j] * k[j][i];
        const escala = tolerancia * (1 + Math.max(Math.abs(y[i]), Math.abs(siguiente[i])));
        error = Math.max(error, Math.abs(paso * suma) / escala);
      }

      const factor = Math.min(5, Math.max(0.2, 0.9 * Math.pow(error || 1e-10, -0.2)));
      if (error <= 1) {
        t = ultimo ? objetivo : t + paso;
        [y, siguiente] = [siguiente, y];
        // La última etapa de un paso es la primera del siguiente (FSAL).
        [k[0], k[6]] = [k[6], k[0]];
        h = ultimo ? Math.max(h, paso * factor) : paso * factor;
      } else {
        h = paso * factor;
      }
    }
    estados.push(y.slice());
  }
  return { estados, dt, completa: true };
}
