import Anthropic from "@anthropic-ai/sdk";
import { crearHerramientas } from "./herramientas.ts";
import { describirContexto, INSTRUCCIONES } from "./prompt.ts";
import type { PeticionTutor } from "./protocolo.ts";
import { crearVoz, ESPERA_MS, FalloTutor, MAX_TOKENS, MAX_VUELTAS, type Emitir } from "./turno.ts";

const MODELO_POR_DEFECTO = "claude-opus-5-6";

export async function conversarConAnthropic(
  { mensajes, contexto }: PeticionTutor,
  emitir: Emitir,
  signal: AbortSignal,
): Promise<void> {
  const cliente = new Anthropic({ timeout: ESPERA_MS });
  const modelo = process.env.ANTHROPIC_MODEL || MODELO_POR_DEFECTO;
  const ultimo = mensajes.length - 1;

  const ejecucion = cliente.beta.messages.toolRunner(
    {
      model: modelo,
      max_tokens: MAX_TOKENS,
      max_iterations: MAX_VUELTAS,
      // Es una charla: importa más responder pronto que pensar mucho.
      output_config: { effort: "low" },
      system: INSTRUCCIONES,
      messages: mensajes.map(({ rol, texto }, i) => ({
        role: rol === "usuario" ? ("user" as const) : ("assistant" as const),
        // El estado va pegado al último mensaje: caduca en cada turno.
        content: i === ultimo ? `${describirContexto(contexto)}\n\n${texto}` : texto,
      })),
      tools: crearHerramientas(emitir),
      stream: true,
      // Si un filtro de seguridad salta por error, contesta otro modelo. Solo con
      // el modelo por defecto, porque no todos lo admiten.
      ...(modelo === MODELO_POR_DEFECTO && {
        betas: ["server-side-fallback-2026-07-01" as const],
        fallbacks: "default" as const,
      }),
    },
    { signal },
  );

  const voz = crearVoz(emitir);
  try {
    for await (const flujo of ejecucion) {
      voz.nuevaVuelta();
      for await (const evento of flujo) {
        if (evento.type === "content_block_delta" && evento.delta.type === "text_delta") voz.decir(evento.delta.text);
      }
      const { stop_reason: motivo } = await flujo.finalMessage();
      if (motivo !== "end_turn" && motivo !== "tool_use") {
        throw new FalloTutor("incompleta", `La respuesta acaba en ${motivo}`);
      }
    }
  } catch (error) {
    throw traducir(error);
  }
  voz.terminar();
}

function traducir(error: unknown): unknown {
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError)
    return new FalloTutor("clave", "Anthropic rechaza la clave", error);
  if (error instanceof Anthropic.RateLimitError) return new FalloTutor("saturado", "Límite de Anthropic", error);
  if (error instanceof Anthropic.APIConnectionError) return new FalloTutor("conexion", "Sin conexión con Anthropic", error);
  return error;
}
