import { conversarConAnthropic } from "./anthropic.ts";
import { conversarConGemini } from "./gemini.ts";
import type { PeticionTutor } from "./protocolo.ts";
import { FalloTutor, type Emitir, type MotivoFallo } from "./turno.ts";

/** Manda la clave que haya. Con las dos, Anthropic. */
function elegirProveedor() {
  if (process.env.ANTHROPIC_API_KEY) return conversarConAnthropic;
  if (process.env.GEMINI_API_KEY) return conversarConGemini;
  return null;
}

export function tutorDisponible(): boolean {
  return elegirProveedor() !== null;
}

/**
 * Lleva un turno completo: el modelo habla, usa herramientas, recibe el resultado
 * y termina. Todo lo visible sale por `emitir` según se produce.
 */
export async function conversar(peticion: PeticionTutor, emitir: Emitir, signal: AbortSignal): Promise<void> {
  const conversarCon = elegirProveedor();
  if (!conversarCon) throw new FalloTutor("clave", "No hay ninguna clave configurada");
  await conversarCon(peticion, emitir, signal);
}

const EXPLICACIONES: Record<MotivoFallo, string> = {
  clave: "La clave del modelo no es válida. Revísala en el servidor.",
  saturado: "El modelo está saturado o se ha agotado su cuota. Espera un minuto y vuelve a preguntar.",
  conexion: "No se ha podido conectar con el modelo. Vuelve a intentarlo.",
  incompleta: "La respuesta se ha quedado a medias. Prueba a preguntarlo de otra forma.",
  otro: "El tutor ha fallado. Los laboratorios siguen funcionando; vuelve a intentarlo.",
};

/** Traduce el fallo a algo que quien usa la web pueda entender. */
export function explicarError(error: unknown): string {
  return EXPLICACIONES[error instanceof FalloTutor ? error.motivo : "otro"];
}
