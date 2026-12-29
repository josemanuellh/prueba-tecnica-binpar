import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

type Bloque = { texto: string } | { herramienta: string; entrada: unknown };
export interface Turno {
  bloques: Bloque[];
  motivo?: string;
}

/** Imita el streaming de la API de mensajes: contesta un turno del guion por petición. */
export async function anthropicFalso(guion: Turno[]) {
  const peticiones: { model: string; messages: { role: string; content: unknown }[] }[] = [];
  const servidor: Server = createServer(async (req, res) => {
    let cuerpo = "";
    for await (const trozo of req) cuerpo += trozo;
    peticiones.push(JSON.parse(cuerpo));
    const turno = guion[Math.min(peticiones.length - 1, guion.length - 1)];

    res.writeHead(200, { "Content-Type": "text/event-stream" });
    const enviar = (type: string, datos: object) =>
      res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...datos })}\n\n`);
    enviar("message_start", {
      message: { id: "msg_1", type: "message", role: "assistant", model: "falso", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } },
    });
    turno.bloques.forEach((bloque, index) => {
      if ("texto" in bloque) {
        enviar("content_block_start", { index, content_block: { type: "text", text: "" } });
        for (const text of bloque.texto.match(/.{1,12}/gs) ?? []) {
          enviar("content_block_delta", { index, delta: { type: "text_delta", text } });
        }
      } else {
        enviar("content_block_start", { index, content_block: { type: "tool_use", id: `toolu_${peticiones.length}_${index}`, name: bloque.herramienta, input: {} } });
        enviar("content_block_delta", { index, delta: { type: "input_json_delta", partial_json: JSON.stringify(bloque.entrada) } });
      }
      enviar("content_block_stop", { index });
    });
    const usaHerramienta = turno.bloques.some((b) => "herramienta" in b);
    enviar("message_delta", {
      delta: { stop_reason: turno.motivo ?? (usaHerramienta ? "tool_use" : "end_turn"), stop_sequence: null },
      usage: { output_tokens: 10 },
    });
    enviar("message_stop", {});
    res.end();
  });
  await new Promise<void>((listo) => servidor.listen(0, "127.0.0.1", listo));
  return {
    url: `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`,
    peticiones,
    cerrar: () => new Promise((listo) => servidor.close(listo)),
  };
}
