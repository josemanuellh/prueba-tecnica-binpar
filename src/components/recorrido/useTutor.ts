import { useCallback, useEffect, useRef, useState } from "react";
import type { AccionRecorrido, EstadoRecorrido } from "@/lib/recorrido/estado";
import { LIMITES, type EventoTutor, type Mensaje, type PeticionTutor } from "@/lib/tutor/protocolo";

export interface MensajeVisible extends Mensaje {
  id: number;
  /** Lo que el tutor ha hecho en la pantalla durante este mensaje. */
  acciones: string[];
}

export function useTutor(estado: EstadoRecorrido, onAccion: (accion: AccionRecorrido) => void) {
  const [mensajes, setMensajes] = useState<MensajeVisible[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortar = useRef<AbortController | null>(null);

  useEffect(() => () => abortar.current?.abort(), []);

  const enviar = useCallback(
    async (texto: string) => {
      const historial = [...mensajes, { id: mensajes.length, rol: "usuario" as const, texto, acciones: [] }];
      const id = historial.length;
      setMensajes([...historial, { id, rol: "tutor", texto: "", acciones: [] }]);
      setOcupado(true);
      setError(null);
      const control = new AbortController();
      abortar.current = control;

      const recibir = (evento: EventoTutor) => {
        if (evento.tipo === "error") setError(evento.mensaje);
        if (evento.tipo === "accion") onAccion(evento.accion);
        if (evento.tipo === "texto" || evento.tipo === "accion") {
          setMensajes((previos) =>
            previos.map((m) => {
              if (m.id !== id) return m;
              return evento.tipo === "texto"
                ? { ...m, texto: m.texto + evento.delta }
                : { ...m, acciones: [...m.acciones, evento.resumen] };
            }),
          );
        }
      };

      try {
        const peticion: PeticionTutor = {
          mensajes: recortar(historial),
          contexto: {
            ultimoDisparo: estado.disparos.at(-1)?.velocidad ?? null,
            par: estado.par,
            perfil: estado.perfil,
          },
        };
        const respuesta = await fetch("/api/tutor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(peticion),
          signal: control.signal,
        });
        if (!respuesta.ok || !respuesta.body) {
          const cuerpo: { mensaje?: string } = await respuesta.json().catch(() => ({}));
          setError(cuerpo.mensaje ?? "El tutor no responde. Vuelve a intentarlo.");
        } else {
          await leerEventos(respuesta.body, recibir);
        }
      } catch {
        if (!control.signal.aborted) setError("Se ha cortado la conexión con el tutor. Vuelve a intentarlo.");
      }
      // Un turno fallido sin contenido no debe quedar como un hueco en la charla.
      setMensajes((previos) => previos.filter((m) => m.id !== id || m.texto || m.acciones.length));
      setOcupado(false);
    },
    [mensajes, estado, onAccion],
  );

  return { mensajes, ocupado, error, enviar };
}

/** Últimos mensajes con texto, empezando siempre por uno del usuario. */
export function recortar(mensajes: readonly Mensaje[]): Mensaje[] {
  const conTexto = mensajes
    .filter((m) => m.texto.trim())
    .map(({ rol, texto }) => ({ rol, texto }))
    .slice(-LIMITES.mensajes);
  return conTexto.slice(conTexto.findIndex((m) => m.rol === "usuario"));
}

async function leerEventos(cuerpo: ReadableStream<Uint8Array>, recibir: (evento: EventoTutor) => void) {
  const lector = cuerpo.getReader();
  const decodificador = new TextDecoder();
  let pendiente = "";
  let terminado = false;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    pendiente += decodificador.decode(value, { stream: true });
    const lineas = pendiente.split("\n");
    pendiente = lineas.pop() ?? "";
    for (const linea of lineas) {
      const evento = JSON.parse(linea) as EventoTutor;
      if (evento.tipo === "fin" || evento.tipo === "error") terminado = true;
      recibir(evento);
    }
  }
  if (!terminado) recibir({ tipo: "error", mensaje: "La respuesta se ha cortado. Vuelve a intentarlo." });
}
