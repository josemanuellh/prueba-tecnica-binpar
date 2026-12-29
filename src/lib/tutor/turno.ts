import type { EventoTutor } from "./protocolo.ts";

/** Lo que comparten los proveedores: cómo sale el texto y cómo se cuentan los fallos. */

export type Emitir = (evento: EventoTutor) => void;

/** Vueltas de modelo y herramientas que caben en una respuesta. */
export const MAX_VUELTAS = 6;
export const MAX_TOKENS = 8000;
export const ESPERA_MS = 60_000;

export type MotivoFallo = "clave" | "saturado" | "conexion" | "incompleta" | "otro";

export class FalloTutor extends Error {
  readonly motivo: MotivoFallo;
  constructor(motivo: MotivoFallo, detalle: string, causa?: unknown) {
    super(detalle, { cause: causa });
    this.motivo = motivo;
  }
}

/** Emite el texto y separa en párrafos lo que se dice antes y después de un experimento. */
export function crearVoz(emitir: Emitir) {
  let haHablado = false;
  let separar = false;
  return {
    nuevaVuelta() {
      separar = haHablado;
    },
    decir(delta: string) {
      if (!delta) return;
      emitir({ tipo: "texto", delta: separar ? `\n\n${delta}` : delta });
      separar = false;
      haHablado = true;
    },
    terminar() {
      if (!haHablado) throw new FalloTutor("incompleta", "El modelo ha acabado sin decir nada");
    },
  };
}
