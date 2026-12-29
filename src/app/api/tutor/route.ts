import { conversar, explicarError, tutorDisponible } from "@/lib/tutor/conversar";
import { permitirPeticion } from "@/lib/tutor/limite";
import { peticionSchema, type EventoTutor } from "@/lib/tutor/protocolo";

export const maxDuration = 60;

function fallo(mensaje: string, status: number): Response {
  return Response.json({ mensaje }, { status });
}

export async function POST(request: Request): Promise<Response> {
  if (!tutorDisponible()) return fallo("El tutor no está configurado en este servidor.", 503);

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (!permitirPeticion(ip)) return fallo("Demasiadas preguntas seguidas. Espera unos minutos.", 429);

  const peticion = peticionSchema.safeParse(await request.json().catch(() => null));
  if (!peticion.success) return fallo("La petición no es válida.", 400);

  const abortar = new AbortController();
  request.signal.addEventListener("abort", () => abortar.abort());
  const codificador = new TextEncoder();

  const cuerpo = new ReadableStream<Uint8Array>({
    async start(control) {
      const emitir = (evento: EventoTutor) => {
        if (!abortar.signal.aborted) control.enqueue(codificador.encode(`${JSON.stringify(evento)}\n`));
      };
      try {
        await conversar(peticion.data, emitir, abortar.signal);
        emitir({ tipo: "fin" });
      } catch (error) {
        if (!abortar.signal.aborted) console.error("Tutor:", error);
        emitir({ tipo: "error", mensaje: explicarError(error) });
      }
      if (!abortar.signal.aborted) control.close();
    },
    cancel() {
      abortar.abort();
    },
  });
  return new Response(cuerpo, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
