/** Ley de gravitación en unidades relativas: G = 1, para que las proporciones se vean. */
export interface ParDeCuerpos {
  masa1: number;
  masa2: number;
  distancia: number;
}

export const RANGO_MASA = { min: 1, max: 4, paso: 1 } as const;
export const RANGO_DISTANCIA = { min: 1, max: 4, paso: 0.5 } as const;
export const PAR_INICIAL: ParDeCuerpos = { masa1: 2, masa2: 1, distancia: 2 };

export function fuerza({ masa1, masa2, distancia }: ParDeCuerpos): number {
  return (masa1 * masa2) / distancia ** 2;
}

/** Cuántas veces la fuerza de la posición inicial. */
export function vecesInicial(par: ParDeCuerpos): number {
  return fuerza(par) / fuerza(PAR_INICIAL);
}
