import type { Trayectoria } from "../fisica/integrador.ts";
import { empujar, simularTresCuerpos } from "../fisica/tresCuerpos.ts";
import type { Orbita } from "./catalogo.ts";

export const VUELTAS_CON_EMPUJON = 12;
const MUESTRAS_POR_VUELTA = 3000;
const calculadas = new Map<string, Trayectoria>();

/** Una vuelta exacta. Se reproduce en bucle, así que no acumula error por mucho que se mire. */
export function trayectoriaDe({ slug, inicial, periodo }: Orbita): Trayectoria {
  let trayectoria = calculadas.get(slug);
  if (!trayectoria) {
    trayectoria = simularTresCuerpos(inicial, periodo, { muestras: MUESTRAS_POR_VUELTA, tolerancia: 1e-12 });
    calculadas.set(slug, trayectoria);
  }
  return trayectoria;
}

export interface Prueba {
  trayectoria: Trayectoria;
  /** Vuelta en la que un cuerpo se sale claramente de la figura; null si aguanta. */
  rotaEnVuelta: number | null;
}

/** La figura se da por rota al alejarse un cuerpo la mitad más de lo que le toca. */
const FACTOR_ROTURA = 1.5;
/** A partir de aquí ya no hay nada que ver: se corta y la animación vuelve a empezar. */
const FACTOR_CORTE = 4;

/** Varias vueltas seguidas tras alterar la velocidad del cuerpo 1. */
export function probarEmpujon(orbita: Orbita, fraccion: number): Prueba {
  const { estados, ...resto } = simularTresCuerpos(
    empujar(orbita.inicial, fraccion),
    orbita.periodo * VUELTAS_CON_EMPUJON,
    { muestras: MUESTRAS_POR_VUELTA * VUELTAS_CON_EMPUJON, tolerancia: 1e-10 },
  );
  const lejania = (y: ArrayLike<number>) =>
    Math.max(Math.hypot(y[0], y[1]), Math.hypot(y[2], y[3]), Math.hypot(y[4], y[5]));
  const normal = Math.max(...trayectoriaDe(orbita).estados.map(lejania));
  const rotura = estados.findIndex((y) => lejania(y) > normal * FACTOR_ROTURA);
  const corte = estados.findIndex((y) => lejania(y) > normal * FACTOR_CORTE);
  return {
    trayectoria: { ...resto, estados: corte < 0 ? estados : estados.slice(0, corte) },
    rotaEnVuelta: rotura < 0 ? null : Math.floor(rotura / MUESTRAS_POR_VUELTA) + 1,
  };
}
