import { posicionesEn } from "@/lib/fisica/tresCuerpos";
import type { Trayectoria } from "@/lib/fisica/integrador";

/** Los mismos lápices que en globals.css: el canvas no puede leer variables CSS. */
export const COLORES = ["#b92d1a", "#1c4bc4", "#14181b"] as const;

export interface Encuadre {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

export function encuadrar({ estados }: Trayectoria): Encuadre {
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const y of estados) {
    for (let i = 0; i < 6; i += 2) {
      x0 = Math.min(x0, y[i]);
      x1 = Math.max(x1, y[i]);
      y0 = Math.min(y0, y[i + 1]);
      y1 = Math.max(y1, y[i + 1]);
    }
  }
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, ancho: x1 - x0, alto: y1 - y0 };
}

export interface OpcionesDibujo {
  trayectoria: Trayectoria;
  encuadre: Encuadre;
  tiempo: number;
  /** Dibuja de fondo el recorrido entero, además de la estela. */
  recorrido: boolean;
  /** El movimiento se repite, así que la estela puede venir del final. */
  enBucle: boolean;
  /** Aleja la vista si algún cuerpo se sale del encuadre. */
  seguir: boolean;
  /** Números dentro de los cuerpos, para no depender del color. */
  numerados: boolean;
}

const DURACION_ESTELA = 1.1;
const TRAMOS_ESTELA = 110;
const posiciones = new Float64Array(6);

/** Pinta un fotograma. Las medidas van en píxeles CSS. */
export function dibujar(ctx: CanvasRenderingContext2D, ancho: number, alto: number, op: OpcionesDibujo): void {
  const { trayectoria, encuadre, tiempo } = op;
  const { estados, dt } = trayectoria;
  const radio = Math.max(5, Math.min(ancho, alto) * (op.numerados ? 0.024 : 0.03));
  const margen = radio * 2.5;
  let [anchoVisto, altoVisto] = [Math.max(encuadre.ancho, 0.01), Math.max(encuadre.alto, 0.01)];
  if (op.seguir) {
    posicionesEn(trayectoria, tiempo, posiciones);
    for (let i = 0; i < 6; i += 2) {
      anchoVisto = Math.max(anchoVisto, 2 * Math.abs(posiciones[i] - encuadre.x));
      altoVisto = Math.max(altoVisto, 2 * Math.abs(posiciones[i + 1] - encuadre.y));
    }
  }
  const escala = Math.min((ancho - 2 * margen) / anchoVisto, (alto - 2 * margen) / altoVisto);
  const px = (x: number) => ancho / 2 + (x - encuadre.x) * escala;
  const py = (y: number) => alto / 2 - (y - encuadre.y) * escala;

  ctx.clearRect(0, 0, ancho, alto);
  // Extremos rectos: con redondeados, los tramos translúcidos se pisan y salen cuentas.
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";

  if (op.recorrido) {
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.45;
    for (let c = 0; c < 3; c++) {
      ctx.strokeStyle = COLORES[c];
      ctx.beginPath();
      for (const y of estados) ctx.lineTo(px(y[2 * c]), py(y[2 * c + 1]));
      ctx.stroke();
    }
  }

  const duracion = (estados.length - 1) * dt;
  const instante = (t: number) => (t >= 0 ? t : op.enBucle ? t + duracion : 0);
  ctx.lineWidth = radio * 0.7;
  for (let i = 0; i < TRAMOS_ESTELA; i++) {
    const desde = tiempo - DURACION_ESTELA * (1 - i / TRAMOS_ESTELA);
    const hasta = desde + DURACION_ESTELA / TRAMOS_ESTELA;
    posicionesEn(trayectoria, instante(desde), posiciones);
    const previas = Array.from(posiciones);
    posicionesEn(trayectoria, instante(hasta), posiciones);
    ctx.globalAlpha = 0.5 * ((i + 1) / TRAMOS_ESTELA) ** 1.5;
    for (let c = 0; c < 3; c++) {
      ctx.strokeStyle = COLORES[c];
      ctx.beginPath();
      ctx.moveTo(px(previas[2 * c]), py(previas[2 * c + 1]));
      ctx.lineTo(px(posiciones[2 * c]), py(posiciones[2 * c + 1]));
      ctx.stroke();
    }
  }

  ctx.globalAlpha = 1;
  posicionesEn(trayectoria, tiempo, posiciones);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${Math.round(radio * 1.3)}px system-ui, sans-serif`;
  for (let c = 0; c < 3; c++) {
    const x = px(posiciones[2 * c]);
    const y = py(posiciones[2 * c + 1]);
    ctx.fillStyle = COLORES[c];
    ctx.beginPath();
    ctx.arc(x, y, radio, 0, 2 * Math.PI);
    ctx.fill();
    if (op.numerados) {
      ctx.fillStyle = "#fff";
      ctx.fillText(String(c + 1), x, y + radio * 0.08);
    }
  }
}
