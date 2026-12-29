import { useId } from "react";
import estilos from "./Deslizador.module.css";

interface Props {
  etiqueta: string;
  valor: number;
  min: number;
  max: number;
  paso: number;
  /** Valor con unidades, tal como debe leerse. */
  texto: string;
  onCambio: (valor: number) => void;
}

export function Deslizador({ etiqueta, valor, min, max, paso, texto, onCambio }: Props) {
  const id = useId();
  return (
    <div className={estilos.deslizador}>
      <label htmlFor={id}>{etiqueta}</label>
      <output htmlFor={id}>{texto}</output>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={paso}
        value={valor}
        aria-valuetext={texto}
        onChange={(e) => onCambio(e.target.valueAsNumber)}
      />
    </div>
  );
}
