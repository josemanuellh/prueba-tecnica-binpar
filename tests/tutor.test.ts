import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/tutor/route";
import { PAR_INICIAL } from "@/lib/fisica/fuerza";
import { ESTADO_INICIAL } from "@/lib/recorrido/estado";
import { permitirPeticion } from "@/lib/tutor/limite";
import type { EventoTutor, PeticionTutor } from "@/lib/tutor/protocolo";
import { anthropicFalso, type Turno } from "./anthropicFalso";

const peticion: PeticionTutor = {
  mensajes: [{ rol: "usuario", texto: "La Luna cae pero va de lado" }],
  contexto: { ultimoDisparo: 6, par: PAR_INICIAL, perfil: ESTADO_INICIAL.perfil },
};
let ip = 0;
const llamar = (cuerpo: unknown) =>
  POST(
    new Request("http://local/api/tutor", {
      method: "POST",
      body: JSON.stringify(cuerpo),
      headers: { "x-forwarded-for": `10.0.0.${ip++}` },
    }),
  );
const eventos = async (respuesta: Response): Promise<EventoTutor[]> =>
  (await respuesta.text()).trim().split("\n").map((linea) => JSON.parse(linea));

let falso: Awaited<ReturnType<typeof anthropicFalso>> | undefined;
async function preparar(guion: Turno[]) {
  falso = await anthropicFalso(guion);
  vi.stubEnv("ANTHROPIC_BASE_URL", falso.url);
  return falso;
}

beforeEach(() => {
  vi.stubEnv("ANTHROPIC_API_KEY", "clave-de-prueba");
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(async () => {
  await falso?.cerrar();
  falso = undefined;
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("/api/tutor", () => {
  it("maneja el laboratorio y le da al modelo el resultado calculado", async () => {
    const { peticiones } = await preparar([
      { bloques: [{ texto: "Vamos a verlo." }, { herramienta: "disparar_canon", entrada: { velocidad_km_s: 7.4 } }] },
      { bloques: [{ herramienta: "valorar_concepto", entrada: { concepto: "orbita", nivel: "demostrado" } }] },
      { bloques: [{ texto: "Ha dado la vuelta." }] },
    ]);
    const recibidos = await eventos(await llamar(peticion));

    const texto = recibidos.map((e) => (e.tipo === "texto" ? e.delta : "")).join("");
    expect(texto).toBe("Vamos a verlo.\n\nHa dado la vuelta.");
    expect(recibidos.filter((e) => e.tipo === "accion").map((e) => e.accion)).toEqual([
      { tipo: "experimentar", experimento: { tipo: "disparo", velocidad: 7.4 } },
      { tipo: "valorar", concepto: "orbita", nivel: "demostrado" },
    ]);
    expect(recibidos.at(-1)).toEqual({ tipo: "fin" });
    expect(JSON.stringify(peticiones[0].messages)).toContain("resultado: cae");
    expect(JSON.stringify(peticiones[1].messages.at(-1))).toContain("orbita");
  });

  it("no ejecuta una herramienta con valores fuera de rango", async () => {
    const { peticiones } = await preparar([
      { bloques: [{ herramienta: "disparar_canon", entrada: { velocidad_km_s: 900 } }] },
      { bloques: [{ texto: "Eso no se puede." }] },
    ]);
    const recibidos = await eventos(await llamar(peticion));
    expect(recibidos.some((e) => e.tipo === "accion")).toBe(false);
    expect(JSON.stringify(peticiones[1].messages.at(-1))).toContain('"is_error":true');
  });

  it.each(["refusal", "max_tokens"])("avisa si la respuesta acaba en %s", async (motivo) => {
    await preparar([{ bloques: [{ texto: "Pues" }], motivo }]);
    expect((await eventos(await llamar(peticion))).at(-1)?.tipo).toBe("error");
  });

  it("rechaza peticiones mal formadas", async () => {
    expect((await llamar({ ...peticion, mensajes: [] })).status).toBe(400);
    const largo = { rol: "usuario", texto: "a".repeat(801) };
    expect((await llamar({ ...peticion, mensajes: [largo] })).status).toBe(400);
  });

  it("sin clave responde 503", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect((await llamar(peticion)).status).toBe(503);
  });
});

it("limita las peticiones por IP y se recupera al pasar la ventana", () => {
  const resultados = Array.from({ length: 31 }, () => permitirPeticion("1.2.3.4", 1000));
  expect(resultados.filter(Boolean)).toHaveLength(30);
  expect(permitirPeticion("1.2.3.4", 1000 + 11 * 60_000)).toBe(true);
});
