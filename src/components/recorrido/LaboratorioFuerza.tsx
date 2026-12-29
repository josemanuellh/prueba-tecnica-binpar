import { useRef, type PointerEvent } from "react";
import { Deslizador } from "@/components/comunes/Deslizador";
import { fuerza, RANGO_DISTANCIA, RANGO_MASA, vecesInicial, type ParDeCuerpos } from "@/lib/fisica/fuerza";
import { compararFuerza, numero } from "@/lib/formato";
import estilos from "./Laboratorio.module.css";

interface Props {
  par: ParDeCuerpos;
  onCambio: (par: ParDeCuerpos) => void;
}

const ANCHO = 600;
const CENTRO = ANCHO / 2;
const PIXELES_POR_UNIDAD = 112;
const SUELO = 130;

/** El volumen es proporcional a la masa, así que el radio va con la raíz cúbica. */
const radio = (masa: number) => 20 * Math.cbrt(masa);

export function LaboratorioFuerza({ par, onCambio }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const { masa1, masa2, distancia } = par;
  const f = fuerza(par);
  const separacion = (distancia * PIXELES_POR_UNIDAD) / 2;
  const x1 = CENTRO - separacion;
  const x2 = CENTRO + separacion;

  function arrastrar(e: PointerEvent<SVGGElement>) {
    if (!svg.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const caja = svg.current.getBoundingClientRect();
    const x = ((e.clientX - caja.left) / caja.width) * ANCHO;
    const bruta = (2 * Math.abs(x - CENTRO)) / PIXELES_POR_UNIDAD;
    const { min, max, paso } = RANGO_DISTANCIA;
    const nueva = Math.min(max, Math.max(min, Math.round(bruta / paso) * paso));
    if (nueva !== distancia) onCambio({ ...par, distancia: nueva });
  }

  const cuerpo = (x: number, masa: number, clase: string) => (
    <g
      className={estilos.cuerpo}
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={arrastrar}
    >
      <circle cx={x} cy={SUELO} r={radio(masa) + 10} fill="transparent" />
      <circle cx={x} cy={SUELO} r={radio(masa)} className={clase} />
      <text x={x} y={SUELO} className={estilos.masa}>{numero(masa)}</text>
    </g>
  );

  return (
    <div className={estilos.laboratorio} id="fuerza">
      <svg
        ref={svg}
        className={estilos.escena}
        viewBox={`0 0 ${ANCHO} 260`}
        role="img"
        aria-label={`Dos cuerpos de masas ${masa1} y ${masa2} a distancia ${distancia}. Cada uno tira del otro con fuerza ${numero(f)}.`}
      >
        <line x1={x1} x2={x2} y1={SUELO} y2={SUELO} className={estilos.regla} />
        <Flecha x={x1} y={48} fuerza={f} sentido={1} clase={estilos.primero} />
        <Flecha x={x2} y={212} fuerza={f} sentido={-1} clase={estilos.segundo} />
        {cuerpo(x1, masa1, estilos.primero)}
        {cuerpo(x2, masa2, estilos.segundo)}
      </svg>

      <div className={estilos.formula}>
        <p aria-hidden="true" className={estilos.ecuacion}>
          F =
          <span className={estilos.fraccion}>
            <span>
              <b className={estilos.textoPrimero}>{numero(masa1)}</b> × <b className={estilos.textoSegundo}>{numero(masa2)}</b>
            </span>
            <span>
              {numero(distancia)}<sup>2</sup>
            </span>
          </span>
          = {numero(f, 3)}
        </p>
        <p className={estilos.resultado} aria-live="polite">
          <strong>{compararFuerza(vecesInicial(par))}</strong> Masa por masa, dividido entre la distancia por sí misma.
        </p>
      </div>

      <div className={estilos.controles} data-columnas>
        <Deslizador etiqueta="Masa roja" valor={masa1} {...RANGO_MASA} texto={numero(masa1)} onCambio={(v) => onCambio({ ...par, masa1: v })} />
        <Deslizador etiqueta="Masa azul" valor={masa2} {...RANGO_MASA} texto={numero(masa2)} onCambio={(v) => onCambio({ ...par, masa2: v })} />
        <Deslizador etiqueta="Distancia" valor={distancia} {...RANGO_DISTANCIA} texto={numero(distancia)} onCambio={(v) => onCambio({ ...par, distancia: v })} />
      </div>
      <p className={estilos.nota}>
        Arrastra los cuerpos o usa los controles. Cada flecha es el tirón que siente un cuerpo, y su superficie es
        proporcional a la fuerza. Unidades simplificadas, con G = 1.
      </p>
    </div>
  );
}

interface FlechaProps {
  x: number;
  y: number;
  fuerza: number;
  sentido: 1 | -1;
  clase: string;
}

/** Largo y grosor crecen con la raíz de la fuerza, así que la superficie es proporcional a ella. */
function Flecha({ x, y, fuerza, sentido, clase }: FlechaProps) {
  const escala = 1.5 * Math.sqrt(fuerza) * sentido;
  return (
    <path
      className={clase}
      d="M0 -3 H18 V-7 L30 0 L18 7 V3 H0Z"
      transform={`translate(${x} ${y}) scale(${escala} ${Math.abs(escala)})`}
    />
  );
}
