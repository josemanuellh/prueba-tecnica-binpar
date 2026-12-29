import { FICHAS, type Concepto, type Experimento } from "@/lib/recorrido/conceptos";
import type { EstadoRecorrido } from "@/lib/recorrido/estado";
import estilos from "./Pregunta.module.css";

interface Props {
  concepto: Concepto;
  respuestas: EstadoRecorrido["respuestas"];
  onResponder: (respuesta: { concepto: Concepto; opcion: number }) => void;
  onProbar: (experimento: Experimento) => void;
}

export function Pregunta({ concepto, respuestas, onResponder, onProbar }: Props) {
  const { pregunta, opciones, experimento, textoExperimento } = FICHAS[concepto];
  const elegida = respuestas[concepto];
  const opcion = elegida === undefined ? null : opciones[elegida];

  return (
    <fieldset className={estilos.pregunta} id={`pregunta-${concepto}`}>
      <legend>{pregunta}</legend>
      <div className={estilos.opciones}>
        {opciones.map(({ texto }, i) => (
          <label key={texto} className={estilos.opcion}>
            <input
              type="radio"
              name={concepto}
              checked={elegida === i}
              onChange={() => onResponder({ concepto, opcion: i })}
            />
            {texto}
          </label>
        ))}
      </div>
      <div aria-live="polite">
        {opcion && (
          <div className={estilos.respuesta}>
            <p>
              <strong>{opcion.correcta ? "Bien visto." : "No exactamente."}</strong> {opcion.comentario}
            </p>
            <button type="button" className="boton" onClick={() => onProbar(experimento)}>{textoExperimento}</button>
          </div>
        )}
      </div>
    </fieldset>
  );
}
