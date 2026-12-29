import { z } from "zod";
import { VELOCIDAD } from "../fisica/canon.ts";
import { RANGO_DISTANCIA, RANGO_MASA } from "../fisica/fuerza.ts";
import { CONCEPTOS } from "../recorrido/conceptos.ts";
import type { AccionRecorrido } from "../recorrido/estado.ts";

/** Contrato entre el navegador y /api/tutor. */

export const LIMITES = { caracteres: 800, mensajes: 24 } as const;

export const velocidadSchema = z.number().min(VELOCIDAD.min).max(VELOCIDAD.max);
export const parSchema = z.object({
  masa1: z.number().min(RANGO_MASA.min).max(RANGO_MASA.max),
  masa2: z.number().min(RANGO_MASA.min).max(RANGO_MASA.max),
  distancia: z.number().min(RANGO_DISTANCIA.min).max(RANGO_DISTANCIA.max),
});
const nivelSchema = z.enum(["pendiente", "dudoso", "intuido", "demostrado"]);

export const peticionSchema = z.object({
  mensajes: z
    .array(
      z.object({
        rol: z.enum(["usuario", "tutor"]),
        texto: z.string().trim().min(1).max(6000),
      }),
    )
    .min(1)
    .max(LIMITES.mensajes)
    .refine((m) => m.at(0)?.rol === "usuario" && m.at(-1)?.rol === "usuario", "Debe empezar y acabar el usuario")
    .refine(
      (m) => m.every(({ rol, texto }) => rol === "tutor" || texto.length <= LIMITES.caracteres),
      "Mensaje demasiado largo",
    ),
  contexto: z.object({
    ultimoDisparo: velocidadSchema.nullable(),
    par: parSchema,
    perfil: z.record(z.enum(CONCEPTOS), nivelSchema),
  }),
});
export type PeticionTutor = z.infer<typeof peticionSchema>;
export type Mensaje = PeticionTutor["mensajes"][number];
export type ContextoTutor = PeticionTutor["contexto"];

/** La respuesta es una línea JSON por evento (NDJSON), para pintarla según llega. */
export type EventoTutor =
  | { tipo: "texto"; delta: string }
  | { tipo: "accion"; accion: AccionRecorrido; resumen: string }
  | { tipo: "error"; mensaje: string }
  | { tipo: "fin" };
