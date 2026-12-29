import { describe, expect, it } from "vitest";
import { mejorRetorno, refinar, UMBRAL_PERIODICA } from "@/lib/fisica/busqueda";
import { distanciaEstados, empujar, energia } from "@/lib/fisica/tresCuerpos";
import { buscarOrbita, ORBITAS } from "@/lib/orbitas/catalogo";
import { probarEmpujon, trayectoriaDe } from "@/lib/orbitas/trayectorias";

describe.each(ORBITAS)("$nombre", (orbita) => {
  const { estados, completa } = trayectoriaDe(orbita);

  it("vuelve a su arranque al cabo de un periodo", () => {
    expect(completa).toBe(true);
    expect(distanciaEstados(estados.at(-1)!, orbita.inicial)).toBeLessThan(1e-8);
  });

  it("no se repite antes, así que el periodo es el mínimo", () => {
    const intermedios = estados.slice(50, -50).map((y) => distanciaEstados(y, orbita.inicial));
    expect(Math.min(...intermedios)).toBeGreaterThan(0.05);
  });

  it("conserva la energía", () => {
    const energias = estados.map(energia);
    expect(Math.max(...energias) - Math.min(...energias)).toBeLessThan(1e-8);
  });
});

it("el empujón no cambia el momento total", () => {
  const y = empujar(ORBITAS[1].inicial, 0.05);
  expect(y[6] + y[8] + y[10]).toBeCloseTo(0, 12);
  expect(y[7] + y[9] + y[11]).toBeCloseTo(0, 12);
});

it("el buscador llega a Butterfly I desde un punto cercano", () => {
  const partida = mejorRetorno(0.305, 0.127);
  expect(partida.error).toBeGreaterThan(UMBRAL_PERIODICA);
  const hallada = refinar(partida);
  expect(hallada.error).toBeLessThan(UMBRAL_PERIODICA);
  expect(hallada.periodo).toBeCloseTo(6.2347, 3);
});

// Los textos de la galería lo afirman, así que se comprueba.
it.each([
  ["lagrange", 0.001, false],
  ["goggles", 0.005, false],
  ["figura-de-ocho", 0.01, true],
])("%s con un empujón de %d: ¿aguanta? %s", (slug, fraccion, aguanta) => {
  expect(probarEmpujon(buscarOrbita(slug)!, fraccion).rotaEnVuelta === null).toBe(aguanta);
});
