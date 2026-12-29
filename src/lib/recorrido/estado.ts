import { PAR_INICIAL, type ParDeCuerpos } from "../fisica/fuerza.ts";
import { CONCEPTOS, FICHAS, type Concepto, type Experimento } from "./conceptos.ts";

/**
 * Qué ha demostrado saber la persona de cada concepto.
 * Acertar una pregunta con opciones solo llega a «intuido»: puede ser suerte.
 * A «demostrado» se llega explicándolo con palabras propias, y eso lo juzga el tutor.
 */
export type Nivel = "pendiente" | "dudoso" | "intuido" | "demostrado";
export type Perfil = Record<Concepto, Nivel>;

export interface EstadoRecorrido {
  velocidad: number;
  /** Cambia en cada disparo, aunque se repita la velocidad. */
  disparos: { id: number; velocidad: number }[];
  par: ParDeCuerpos;
  perfil: Perfil;
  respuestas: Partial<Record<Concepto, number>>;
}

export type AccionRecorrido =
  | { tipo: "apuntar"; velocidad: number }
  | { tipo: "experimentar"; experimento: Experimento }
  | { tipo: "responder"; concepto: Concepto; opcion: number }
  | { tipo: "valorar"; concepto: Concepto; nivel: "dudoso" | "intuido" | "demostrado" };

/** Como en el dibujo de Newton, se conservan los últimos disparos para comparar. */
const DISPAROS_VISIBLES = 5;

export const ESTADO_INICIAL: EstadoRecorrido = {
  velocidad: 5,
  disparos: [],
  par: PAR_INICIAL,
  perfil: { orbita: "pendiente", distancia: "pendiente", masas: "pendiente", reciprocidad: "pendiente" },
  respuestas: {},
};

export function reducirRecorrido(estado: EstadoRecorrido, accion: AccionRecorrido): EstadoRecorrido {
  switch (accion.tipo) {
    case "apuntar":
      return { ...estado, velocidad: accion.velocidad };
    case "experimentar": {
      if (accion.experimento.tipo === "fuerza") return { ...estado, par: accion.experimento.par };
      const { velocidad } = accion.experimento;
      const id = (estado.disparos.at(-1)?.id ?? 0) + 1;
      return {
        ...estado,
        velocidad,
        disparos: [...estado.disparos, { id, velocidad }].slice(-DISPAROS_VISIBLES),
      };
    }
    case "responder": {
      const { concepto, opcion } = accion;
      const acierto = FICHAS[concepto].opciones[opcion]?.correcta === true;
      const nivel = estado.perfil[concepto] === "demostrado" ? "demostrado" : acierto ? "intuido" : "dudoso";
      return {
        ...estado,
        respuestas: { ...estado.respuestas, [concepto]: opcion },
        perfil: { ...estado.perfil, [concepto]: nivel },
      };
    }
    case "valorar":
      return { ...estado, perfil: { ...estado.perfil, [accion.concepto]: accion.nivel } };
  }
}

/** Lo siguiente que conviene trabajar: primero las dudas y después lo que falta por ver. */
export function siguienteConcepto(perfil: Perfil): Concepto | null {
  const prioridad: Nivel[] = ["dudoso", "pendiente", "intuido"];
  for (const nivel of prioridad) {
    const concepto = CONCEPTOS.find((c) => perfil[c] === nivel);
    if (concepto) return concepto;
  }
  return null;
}
