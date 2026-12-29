import { describe, expect, it } from "vitest";
import { simularDisparo, VELOCIDAD_CIRCULAR, VELOCIDAD_ESCAPE } from "@/lib/fisica/canon";
import { fuerza, PAR_INICIAL, vecesInicial } from "@/lib/fisica/fuerza";
import { CONCEPTOS, FICHAS } from "@/lib/recorrido/conceptos";
import { ESTADO_INICIAL, reducirRecorrido, siguienteConcepto } from "@/lib/recorrido/estado";

describe("cañón de Newton", () => {
  it("distingue caer, orbitar y escapar", () => {
    expect(simularDisparo(5).desenlace).toBe("cae");
    expect(simularDisparo(VELOCIDAD_CIRCULAR).desenlace).toBe("orbita");
    expect(simularDisparo(VELOCIDAD_ESCAPE + 0.01).desenlace).toBe("escapa");
  });

  it("a la velocidad circular mantiene la altura", () => {
    const radios = simularDisparo(VELOCIDAD_CIRCULAR).puntos.map(({ x, y }) => Math.hypot(x, y));
    expect(Math.max(...radios) - Math.min(...radios)).toBeLessThan(0.1);
  });

  it("cae más lejos cuanto más rápido sale", () => {
    const alcances = [0, 2, 4, 6, 7].map((v) => simularDisparo(v).alcance!);
    expect(alcances).toEqual(alcances.toSorted((a, b) => a - b));
  });
});

describe("ley de fuerza", () => {
  it("al doble de distancia queda la cuarta parte", () => {
    expect(vecesInicial({ ...PAR_INICIAL, distancia: PAR_INICIAL.distancia * 2 })).toBe(0.25);
  });
  it("es igual vista desde cualquiera de los dos cuerpos", () => {
    expect(fuerza({ masa1: 4, masa2: 1, distancia: 3 })).toBe(fuerza({ masa1: 1, masa2: 4, distancia: 3 }));
  });
});

describe("recorrido", () => {
  const correcta = (c: (typeof CONCEPTOS)[number]) => FICHAS[c].opciones.findIndex((o) => o.correcta);

  it("cada pregunta tiene una sola respuesta correcta", () => {
    for (const c of CONCEPTOS) expect(FICHAS[c].opciones.filter((o) => o.correcta)).toHaveLength(1);
  });

  it("acertar una opción no basta para darlo por demostrado", () => {
    const estado = reducirRecorrido(ESTADO_INICIAL, { tipo: "responder", concepto: "masas", opcion: correcta("masas") });
    expect(estado.perfil.masas).toBe("intuido");
  });

  it("propone antes lo que se ha fallado", () => {
    const fallo = (correcta("reciprocidad") + 1) % 3;
    const estado = reducirRecorrido(ESTADO_INICIAL, { tipo: "responder", concepto: "reciprocidad", opcion: fallo });
    expect(siguienteConcepto(estado.perfil)).toBe("reciprocidad");
  });

  it("no guarda más de cinco disparos", () => {
    let estado = ESTADO_INICIAL;
    for (let v = 1; v <= 8; v++) {
      estado = reducirRecorrido(estado, { tipo: "experimentar", experimento: { tipo: "disparo", velocidad: v } });
    }
    expect(estado.disparos.map((d) => d.velocidad)).toEqual([4, 5, 6, 7, 8]);
  });
});
