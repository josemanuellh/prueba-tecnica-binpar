import { crearHerramientas } from "./herramientas.ts";
import { describirContexto, INSTRUCCIONES } from "./prompt.ts";
import type { PeticionTutor } from "./protocolo.ts";
import { crearVoz, ESPERA_MS, FalloTutor, MAX_TOKENS, MAX_VUELTAS, type Emitir } from "./turno.ts";

const MODELO_POR_DEFECTO = "gemini-helium";
/**
 * El nivel gratuito se satura a menudo. Si el modelo por defecto falla o no
 * arranca a tiempo, sigue este: explica algo peor, pero contesta enseguida.
 */
const MODELO_DE_REPUESTO = "gemini-3.5-flash-lite";
const PACIENCIA_MS = 12_000;
const URL_API = "https://generativelanguage.googleapis.com/v1beta/interactions?alt=sse";

/** Un paso de la conversación. Los del modelo se devuelven enteros: llevan firmas que la API exige. */
interface Paso {
  type: string;
  [campo: string]: unknown;
}
interface Llamada extends Paso {
  type: "function_call";
  id: string;
  name: string;
  arguments: unknown;
}
interface EventoGemini {
  event_type: string;
  index?: number;
  step?: Paso;
  delta?: { type: string; text?: string; arguments?: string; signature?: string };
  interaction?: { status?: string };
  error?: { code?: string | number; message?: string };
}

/** Lo que se usa de cada herramienta, sin el tipo de entrada: de validarla se encarga `parse`. */
interface Herramienta {
  name: string;
  description: string;
  input_schema: { properties?: unknown; required?: unknown };
  parse(entrada: unknown): unknown;
  run(entrada: unknown): unknown;
}

const esLlamada = (paso: Paso): paso is Llamada => paso.type === "function_call";
const texto = (text: string) => [{ type: "text", text }];

/**
 * Usa la API Interactions por HTTP: solo hace falta una petición, y el SDK de
 * Google añadía 14 MB. Con `store: false` la conversación no se guarda como
 * estado en Google, así que cada vuelta reenvía el historial completo.
 */
export async function conversarConGemini(
  { mensajes, contexto }: PeticionTutor,
  emitir: Emitir,
  signal: AbortSignal,
): Promise<void> {
  const herramientas = crearHerramientas(emitir) as unknown as Herramienta[];
  const ultimo = mensajes.length - 1;
  const historial: Paso[] = mensajes.map(({ rol, texto: dicho }, i) => ({
    type: rol === "usuario" ? "user_input" : "model_output",
    content: texto(i === ultimo ? `${describirContexto(contexto)}\n\n${dicho}` : dicho),
  }));
  const voz = crearVoz(emitir);
  const corte = AbortSignal.any([signal, AbortSignal.timeout(ESPERA_MS)]);

  let modelo = process.env.GEMINI_MODEL || MODELO_POR_DEFECTO;

  const pedirPasos = async (): Promise<Paso[]> => {
    const conRepuesto = modelo === MODELO_POR_DEFECTO;
    const impaciencia = new AbortController();
    const reloj = conRepuesto ? setTimeout(() => impaciencia.abort(), PACIENCIA_MS) : undefined;
    let haEmpezado = false;
    try {
      const respuesta = await pedir(modelo, historial, herramientas, AbortSignal.any([corte, impaciencia.signal]));
      return await leerPasos(respuesta, voz.decir, () => {
        haEmpezado = true;
        clearTimeout(reloj);
      });
    } catch (error) {
      // Con texto ya en pantalla no se cambia de modelo: se repetiría.
      const sirveCambiar = !(error instanceof FalloTutor && error.motivo === "clave");
      if (!conRepuesto || haEmpezado || corte.aborted || !sirveCambiar) throw error;
      console.warn(`Tutor: ${modelo} no contesta, sigue ${MODELO_DE_REPUESTO}.`, error);
      modelo = MODELO_DE_REPUESTO;
      return pedirPasos();
    } finally {
      clearTimeout(reloj);
    }
  };

  for (let vuelta = 0; vuelta < MAX_VUELTAS; vuelta++) {
    voz.nuevaVuelta();
    const pasos = await pedirPasos();
    historial.push(...pasos);

    const llamadas = pasos.filter(esLlamada);
    if (llamadas.length === 0) break;
    for (const llamada of llamadas) historial.push(await ejecutar(llamada, herramientas));
  }
  voz.terminar();
}

async function pedir(
  modelo: string,
  historial: Paso[],
  herramientas: Herramienta[],
  signal: AbortSignal,
): Promise<Response> {
  const respuesta = await fetch(URL_API, {
    method: "POST",
    signal,
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": process.env.GEMINI_API_KEY ?? "",
      "Api-Revision": "2026-05-20",
    },
    body: JSON.stringify({
      model: modelo,
      store: false,
      stream: true,
      system_instruction: INSTRUCCIONES,
      generation_config: { thinking_level: "low", max_output_tokens: MAX_TOKENS },
      input: historial,
      tools: herramientas.map(({ name, description, input_schema }) => ({
        type: "function",
        name,
        description,
        // Gemini solo admite parte de JSON Schema. Los valores los valida Zod igualmente.
        parameters: { type: "object", properties: input_schema.properties, required: input_schema.required },
      })),
    }),
  }).catch((error: unknown) => {
    throw new FalloTutor("conexion", "Sin conexión con Gemini", error);
  });
  if (respuesta.ok) return respuesta;

  const detalle = `Gemini responde ${respuesta.status}: ${(await respuesta.text()).slice(0, 500)}`;
  // Una clave incorrecta llega como 400, igual que una petición mal hecha.
  if (respuesta.status === 401 || respuesta.status === 403 || detalle.includes("API_KEY_INVALID"))
    throw new FalloTutor("clave", detalle);
  if (respuesta.status === 429 || respuesta.status === 503) throw new FalloTutor("saturado", detalle);
  throw new FalloTutor("otro", detalle);
}

/** Recompone los pasos a partir de sus fragmentos y va diciendo el texto según llega. */
async function leerPasos(
  respuesta: Response,
  decir: (delta: string) => void,
  alEmpezar: () => void,
): Promise<Paso[]> {
  const pasos: Paso[] = [];
  const argumentos: string[] = [];
  let estado: string | undefined;

  for await (const { event_type: tipo, index = 0, step, delta, interaction, error } of leerEventos(respuesta)) {
    if (tipo === "error") throw new FalloTutor("otro", `Gemini falla a mitad: ${error?.code} ${error?.message}`);
    if (tipo === "interaction.completed") estado = interaction?.status;
    if (tipo === "step.start" && step) pasos[index] = { ...step };
    // Pensar no cuenta como empezar: ahí es donde se queda parado cuando está saturado.
    if (tipo === "step.start" && step && step.type !== "thought") alEmpezar();
    const paso = pasos[index];
    if (tipo !== "step.delta" || !delta || !paso) continue;

    if (delta.signature) paso.signature = delta.signature;
    if (delta.type === "arguments_delta") argumentos[index] = (argumentos[index] ?? "") + (delta.arguments ?? "");
    if (delta.type === "text" && paso.type === "model_output") {
      const [previo] = (paso.content as { text: string }[] | undefined) ?? [];
      paso.content = texto((previo?.text ?? "") + (delta.text ?? ""));
      decir(delta.text ?? "");
    }
  }
  if (estado !== "completed" && estado !== "requires_action") {
    throw new FalloTutor("incompleta", `La respuesta acaba en ${estado ?? "un corte"}`);
  }
  argumentos.forEach((json, i) => {
    pasos[i].arguments = JSON.parse(json);
  });
  return pasos.filter(Boolean);
}

async function* leerEventos(respuesta: Response): AsyncGenerator<EventoGemini> {
  if (!respuesta.body) return;
  const lector = respuesta.body.getReader();
  const decodificador = new TextDecoder();
  let pendiente = "";
  while (true) {
    const { done, value } = await lector.read().catch((error: unknown) => {
      throw new FalloTutor("conexion", "Gemini se corta a mitad", error);
    });
    if (done) return;
    pendiente += decodificador.decode(value, { stream: true });
    const lineas = pendiente.split("\n");
    pendiente = lineas.pop() ?? "";
    for (const linea of lineas) {
      const datos = linea.startsWith("data:") ? linea.slice(5).trim() : "";
      if (datos && datos !== "[DONE]") yield JSON.parse(datos);
    }
  }
}

/** Valida y ejecuta. Un fallo vuelve al modelo como resultado, para que pueda corregirse. */
async function ejecutar({ id, name, arguments: entrada }: Llamada, herramientas: Herramienta[]): Promise<Paso> {
  const resultado = (dicho: string, is_error = false): Paso => ({
    type: "function_result",
    name,
    call_id: id,
    result: texto(dicho),
    is_error,
  });
  const herramienta = herramientas.find((h) => h.name === name);
  if (!herramienta) return resultado(`No existe la herramienta ${name}`, true);
  try {
    return resultado(String(await herramienta.run(herramienta.parse(entrada))));
  } catch (error) {
    return resultado(error instanceof Error ? error.message : String(error), true);
  }
}
