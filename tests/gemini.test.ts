import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAR_INICIAL } from "@/lib/fisica/fuerza";
import { ESTADO_INICIAL } from "@/lib/recorrido/estado";
import { conversar, explicarError, tutorDisponible } from "@/lib/tutor/conversar";
import type { EventoTutor, PeticionTutor } from "@/lib/tutor/protocolo";

const peticion: PeticionTutor = {
  mensajes: [
    { rol: "usuario", texto: "Hola" },
    { rol: "tutor", texto: "¿Por qué no se cae la Luna?" },
    { rol: "usuario", texto: "Sí cae, pero va de lado" },
  ],
  contexto: { ultimoDisparo: 6, par: PAR_INICIAL, perfil: ESTADO_INICIAL.perfil },
};

/** Los formatos salen de la documentación de la API Interactions (streaming y function calling). */
const pensar = (index: number) => [
  { event_type: "step.start", index, step: { type: "thought" } },
  { event_type: "step.delta", index, delta: { type: "thought_signature", signature: "firma-1" } },
  { event_type: "step.stop", index },
];
const hablar = (index: number, ...trozos: string[]) => [
  { event_type: "step.start", index, step: { type: "model_output" } },
  ...trozos.map((text) => ({ event_type: "step.delta", index, delta: { type: "text", text } })),
  { event_type: "step.stop", index },
];
const llamar = (index: number, name: string, ...trozos: string[]) => [
  { event_type: "step.start", index, step: { type: "function_call", id: `id-${index}`, name, arguments: {}, signature: "firma-2" } },
  ...trozos.map((args) => ({ event_type: "step.delta", index, delta: { type: "arguments_delta", arguments: args } })),
  { event_type: "step.stop", index },
];
const acabar = (status: string) => [{ event_type: "interaction.completed", interaction: { status } }];

/** Parte los bytes cada 7 para que los cortes caigan en mitad de líneas y de tildes. */
function sse(eventos: { event_type: string }[]): Response {
  const lineas = eventos.map((e) => `event: ${e.event_type}\ndata: ${JSON.stringify(e)}\n\n`).join("");
  const bytes = new TextEncoder().encode(`${lineas}event: done\ndata: [DONE]\n\n`);
  return new Response(
    new ReadableStream({
      start(control) {
        for (let i = 0; i < bytes.length; i += 7) control.enqueue(bytes.slice(i, i + 7));
        control.close();
      },
    }),
  );
}

interface Cuerpo {
  model: string;
  store: boolean;
  input: Record<string, unknown>[];
  tools: { name: string; parameters: object }[];
}
function guion(...respuestas: Response[]) {
  const falso = vi.fn<typeof fetch>(async () => respuestas.shift() ?? Response.error());
  vi.stubGlobal("fetch", falso);
  return (i: number): Cuerpo => JSON.parse(String(falso.mock.calls[i][1]?.body));
}
async function hablarConTutor() {
  const eventos: EventoTutor[] = [];
  await conversar(peticion, (e) => eventos.push(e), new AbortController().signal);
  return {
    texto: eventos.map((e) => (e.tipo === "texto" ? e.delta : "")).join(""),
    acciones: eventos.flatMap((e) => (e.tipo === "accion" ? [e.accion] : [])),
  };
}

beforeEach(() => {
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  vi.stubEnv("GEMINI_API_KEY", "clave-de-prueba");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("tutor con Gemini", () => {
  it("basta con la clave de Gemini", () => {
    expect(tutorDisponible()).toBe(true);
    vi.stubEnv("GEMINI_API_KEY", "");
    expect(tutorDisponible()).toBe(false);
  });

  it("maneja el laboratorio y devuelve al modelo sus pasos intactos y el resultado", async () => {
    const cuerpo = guion(
      sse([
        ...pensar(0),
        ...hablar(1, "Vamos ", "a verlo: ¿órbita?"),
        ...llamar(2, "disparar_canon", '{"velocidad', '_km_s":7.4}'),
        ...llamar(3, "valorar_concepto", '{"concepto":"orbita","nivel":"demostrado"}'),
        ...acabar("requires_action"),
      ]),
      sse([...hablar(0, "Ha dado la vuelta."), ...acabar("completed")]),
    );
    const { texto, acciones } = await hablarConTutor();

    expect(texto).toBe("Vamos a verlo: ¿órbita?\n\nHa dado la vuelta.");
    expect(acciones).toEqual([
      { tipo: "experimentar", experimento: { tipo: "disparo", velocidad: 7.4 } },
      { tipo: "valorar", concepto: "orbita", nivel: "demostrado" },
    ]);

    expect(cuerpo(0).store).toBe(false);
    expect(cuerpo(0).tools).toHaveLength(3);
    expect(cuerpo(0).input.map((p) => p.type)).toEqual(["user_input", "model_output", "user_input"]);
    expect(JSON.stringify(cuerpo(0).input[2])).toContain("resultado: cae");

    const [pensado, dicho, disparo, valoracion, resultado, anotado] = cuerpo(1).input.slice(3);
    expect(pensado).toEqual({ type: "thought", signature: "firma-1" });
    expect(dicho).toEqual({ type: "model_output", content: [{ type: "text", text: "Vamos a verlo: ¿órbita?" }] });
    expect(disparo).toEqual({
      type: "function_call",
      id: "id-2",
      name: "disparar_canon",
      arguments: { velocidad_km_s: 7.4 },
      signature: "firma-2",
    });
    expect(valoracion.id).toBe("id-3");
    expect(resultado).toMatchObject({ type: "function_result", call_id: "id-2", is_error: false });
    expect(JSON.stringify(resultado)).toContain("orbita");
    expect(anotado).toMatchObject({ call_id: "id-3", is_error: false });
  });

  it("no ejecuta una herramienta con valores fuera de rango", async () => {
    const cuerpo = guion(
      sse([...llamar(0, "disparar_canon", '{"velocidad_km_s":900}'), ...acabar("requires_action")]),
      sse([...hablar(0, "Eso no se puede."), ...acabar("completed")]),
    );
    expect((await hablarConTutor()).acciones).toEqual([]);
    expect(cuerpo(1).input.at(-1)).toMatchObject({ type: "function_result", is_error: true });
  });

  it.each([
    ["clave", new Response('[{"error":{"details":[{"reason":"API_KEY_INVALID"}]}}]', { status: 400 }), "clave"],
    ["cuota", new Response("{}", { status: 429 }), "cuota"],
    ["corte por longitud", sse([...hablar(0, "Pues"), ...acabar("incomplete")]), "a medias"],
    ["corte sin final", sse(hablar(0, "Pues")), "a medias"],
    ["error en mitad", sse([{ event_type: "error" }]), "ha fallado"],
  ])("explica el fallo: %s", async (_, respuesta, esperado) => {
    vi.stubEnv("GEMINI_MODEL", "sin-repuesto");
    guion(respuesta);
    const error = await hablarConTutor().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(explicarError(error)).toContain(esperado);
  });

  it("si el modelo por defecto está saturado, sigue el de repuesto", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const cuerpo = guion(new Response("{}", { status: 503 }), sse([...hablar(0, "Hola."), ...acabar("completed")]));
    expect((await hablarConTutor()).texto).toBe("Hola.");
    expect([cuerpo(0).model, cuerpo(1).model]).toEqual(["gemini-helium", "gemini-3.5-flash-lite"]);
    expect(cuerpo(1).input).toEqual(cuerpo(0).input);
  });

  it("no cambia de modelo con texto ya en pantalla", async () => {
    guion(sse([...hablar(0, "Pues"), { event_type: "error" }]), sse([...hablar(0, "Otra"), ...acabar("completed")]));
    await expect(hablarConTutor()).rejects.toThrow("a mitad");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("explica que no hay conexión", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("fetch failed"))));
    expect(explicarError(await hablarConTutor().catch((e: unknown) => e))).toContain("conectar");
  });
});
