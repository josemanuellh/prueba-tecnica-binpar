import { useEffect, useId, useRef, useState } from "react";
import { CONCEPTOS, FICHAS, type Experimento } from "@/lib/recorrido/conceptos";
import { siguienteConcepto, type AccionRecorrido, type EstadoRecorrido, type Nivel } from "@/lib/recorrido/estado";
import { LIMITES } from "@/lib/tutor/protocolo";
import { useTutor } from "./useTutor";
import estilos from "./Tutor.module.css";

interface Props {
  disponible: boolean;
  estado: EstadoRecorrido;
  onAccion: (accion: AccionRecorrido) => void;
  onProbar: (experimento: Experimento) => void;
}

const NIVELES: Record<Nivel, { texto: string; valor: number }> = {
  pendiente: { texto: "Por ver", valor: 0 },
  dudoso: { texto: "Con dudas", valor: 1 },
  intuido: { texto: "Intuido", valor: 2 },
  demostrado: { texto: "Demostrado", valor: 3 },
};

/** En escritorio es una columna fija; en móvil, un panel que sube desde abajo. */
export function Tutor({ disponible, estado, onAccion, onProbar }: Props) {
  const [abierto, setAbierto] = useState(false);
  const idPanel = useId();

  return (
    <aside className={estilos.tutor} aria-label="Tutor" data-abierto={abierto || undefined}>
      <button
        type="button"
        className={estilos.asa}
        aria-expanded={abierto}
        aria-controls={idPanel}
        onClick={() => setAbierto(!abierto)}
      >
        {disponible ? "Hablar con el tutor" : "Tu progreso"}
        <span aria-hidden="true">{abierto ? "Cerrar" : "Abrir"}</span>
      </button>
      <div id={idPanel} className={estilos.panel}>
        <ul className={estilos.perfil} aria-label="Lo que has demostrado">
          {CONCEPTOS.map((concepto) => {
            const { texto, valor } = NIVELES[estado.perfil[concepto]];
            return (
              <li key={concepto}>
                <span>{FICHAS[concepto].titulo}</span>
                <span className={estilos.nivel} data-nivel={estado.perfil[concepto]}>
                  <span aria-hidden="true">{[1, 2, 3].map((n) => <i key={n} data-lleno={n <= valor || undefined} />)}</span>
                  {texto}
                </span>
              </li>
            );
          })}
        </ul>
        {disponible ? (
          <Charla estado={estado} onAccion={onAccion} />
        ) : (
          <ModoReducido estado={estado} onProbar={onProbar} />
        )}
      </div>
    </aside>
  );
}

function Charla({ estado, onAccion }: Pick<Props, "estado" | "onAccion">) {
  const { mensajes, ocupado, error, enviar } = useTutor(estado, onAccion);
  const [texto, setTexto] = useState("");
  const lista = useRef<HTMLDivElement>(null);
  const siguiente = siguienteConcepto(estado.perfil);

  useEffect(() => {
    lista.current?.scrollTo({ top: lista.current.scrollHeight });
  }, [mensajes, error]);

  function mandar(mensaje: string) {
    const limpio = mensaje.trim();
    if (!limpio || ocupado) return;
    setTexto("");
    void enviar(limpio);
  }

  const sugerencias = [
    siguiente ? `Ponme un reto sobre «${FICHAS[siguiente].titulo.toLowerCase()}»` : "Ponme un reto difícil",
    "Enséñame algo en el laboratorio",
  ];

  return (
    <>
      <div className={estilos.mensajes} ref={lista} role="log" aria-label="Conversación" tabIndex={0}>
        {mensajes.length === 0 && (
          <p>
            Cuéntame con tus palabras: <strong>{siguiente ? FICHAS[siguiente].pregunta : "¿qué es una órbita?"}</strong>{" "}
            Yo te digo qué parte tienes clara, y si hace falta lo probamos en el laboratorio.
          </p>
        )}
        {mensajes.map((m) => (
          <div key={m.id} className={estilos.mensaje} data-rol={m.rol}>
            <span className="solo-lectores">{m.rol === "usuario" ? "Tú: " : "Tutor: "}</span>
            {m.texto || m.acciones.length ? <p>{m.texto}</p> : <p className={estilos.pensando}>Pensando…</p>}
            {m.acciones.length > 0 && (
              <ul className={estilos.acciones} aria-label="Lo que ha hecho el tutor">
                {m.acciones.map((accion, i) => <li key={i}>{accion}</li>)}
              </ul>
            )}
          </div>
        ))}
        {error && <p className={estilos.error} role="alert">{error}</p>}
      </div>
      {mensajes.length === 0 && (
        <div className={estilos.sugerencias}>
          {sugerencias.map((s) => (
            <button key={s} type="button" className="boton" onClick={() => mandar(s)}>{s}</button>
          ))}
        </div>
      )}
      <form
        className={estilos.formulario}
        onSubmit={(e) => {
          e.preventDefault();
          mandar(texto);
        }}
      >
        <label htmlFor="mensaje-tutor" className="solo-lectores">Mensaje para el tutor</label>
        <textarea
          id="mensaje-tutor"
          rows={2}
          maxLength={LIMITES.caracteres}
          value={texto}
          placeholder="Yo creo que…"
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              mandar(texto);
            }
          }}
        />
        <button className="boton" data-principal disabled={ocupado || !texto.trim()}>Enviar</button>
      </form>
    </>
  );
}

function ModoReducido({ estado, onProbar }: Pick<Props, "estado" | "onProbar">) {
  const siguiente = siguienteConcepto(estado.perfil);
  const acabado = CONCEPTOS.every((c) => estado.perfil[c] === "intuido");
  const ficha = siguiente && FICHAS[siguiente];
  return (
    <div className={estilos.reducido}>
      <h3>{acabado ? "Las cuatro ideas, acertadas" : "Tu siguiente paso"}</h3>
      {acabado || !ficha ? (
        <p>Prueba a explicárselas a alguien sin mirar la página. Es la mejor forma de saber si las tienes.</p>
      ) : (
        <>
          <p>{estado.perfil[siguiente] === "dudoso" ? ficha.idea : ficha.pregunta}</p>
          <div className={estilos.sugerencias}>
            {estado.perfil[siguiente] === "dudoso" && (
              <button type="button" className="boton" onClick={() => onProbar(ficha.experimento)}>{ficha.textoExperimento}</button>
            )}
            <a className="boton" href={`#pregunta-${siguiente}`}>Ir a la pregunta</a>
          </div>
        </>
      )}
      <p className={estilos.aviso}>
        <strong>Modo reducido, sin modelo de lenguaje.</strong> Las preguntas se corrigen con respuestas ya escritas.
        Para hablar con el tutor, el servidor necesita la variable ANTHROPIC_API_KEY o GEMINI_API_KEY.
      </p>
    </div>
  );
}
