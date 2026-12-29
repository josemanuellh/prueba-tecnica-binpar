import type { ParDeCuerpos } from "../fisica/fuerza.ts";

export const CONCEPTOS = ["orbita", "distancia", "masas", "reciprocidad"] as const;
export type Concepto = (typeof CONCEPTOS)[number];

/** Un experimento que cualquiera puede lanzar: el usuario, una pregunta o el tutor. */
export type Experimento =
  | { tipo: "disparo"; velocidad: number }
  | { tipo: "fuerza"; par: ParDeCuerpos };

interface Opcion {
  texto: string;
  correcta?: true;
  /** Qué hay detrás de elegir esta opción. */
  comentario: string;
}

export interface FichaConcepto {
  titulo: string;
  idea: string;
  pregunta: string;
  opciones: readonly Opcion[];
  experimento: Experimento;
  textoExperimento: string;
}

export const FICHAS: Record<Concepto, FichaConcepto> = {
  orbita: {
    titulo: "Orbitar es caer",
    idea: "La Luna cae sin parar, pero avanza tan rápido de lado que nunca llega al suelo.",
    pregunta: "¿Por qué la Luna no acaba estrellándose contra la Tierra?",
    opciones: [
      {
        texto: "Porque allí arriba ya no llega la gravedad",
        comentario:
          "Sí que llega. Si la gravedad se apagara, la Luna saldría en línea recta y no volvería. Dispara a 12 km/s para ver cómo se aleja algo que la gravedad ya no consigue retener.",
      },
      {
        texto: "Está cayendo, pero también se mueve de lado",
        correcta: true,
        comentario:
          "Eso es. Mientras cae, avanza lo justo para que el suelo se curve y se aparte a la misma velocidad.",
      },
      {
        texto: "Porque otra fuerza la empuja hacia fuera",
        comentario:
          "No hace falta otra fuerza. En el cañón solo actúa la gravedad, y aun así la bala da la vuelta entera si sale lo bastante rápido.",
      },
    ],
    experimento: { tipo: "disparo", velocidad: 7.4 },
    textoExperimento: "Dispara a 7,4 km/s",
  },
  distancia: {
    titulo: "La distancia pesa al cuadrado",
    idea: "Al doble de distancia, la cuarta parte de fuerza. Al triple, la novena.",
    pregunta: "Separas dos cuerpos al doble de distancia. ¿Qué le pasa a la fuerza?",
    opciones: [
      {
        texto: "Se queda en la mitad",
        comentario:
          "Baja más que eso. La distancia se multiplica por sí misma: 2 × 2 = 4, así que la fuerza se divide entre 4.",
      },
      {
        texto: "Se queda en la cuarta parte",
        correcta: true,
        comentario: "Exacto: 2 × 2 = 4, y la fuerza se divide entre 4. Por eso acercarse importa tanto.",
      },
      {
        texto: "No cambia, solo importan las masas",
        comentario: "La distancia también cuenta, y mucho: es lo único de la fórmula que va al cuadrado.",
      },
    ],
    experimento: { tipo: "fuerza", par: { masa1: 2, masa2: 1, distancia: 4 } },
    textoExperimento: "Sepáralos de 2 a 4",
  },
  masas: {
    titulo: "Las masas multiplican",
    idea: "El doble de masa en uno de los cuerpos es el doble de fuerza.",
    pregunta: "Duplicas la masa de uno de los dos cuerpos. ¿Y la fuerza?",
    opciones: [
      {
        texto: "Se duplica",
        correcta: true,
        comentario: "Sí. Y si duplicas las dos masas, la fuerza se multiplica por 4.",
      },
      {
        texto: "Se multiplica por cuatro",
        comentario: "Eso pasaría si duplicaras las dos. Las masas no van al cuadrado; la distancia sí.",
      },
      {
        texto: "Igual: haría falta duplicar las dos",
        comentario: "Basta con tocar una. En la fórmula las masas se multiplican, así que cada una cuenta por su lado.",
      },
    ],
    experimento: { tipo: "fuerza", par: { masa1: 4, masa2: 1, distancia: 2 } },
    textoExperimento: "Sube la masa de 2 a 4",
  },
  reciprocidad: {
    titulo: "El tirón es mutuo",
    idea: "Los dos cuerpos tiran con la misma fuerza, aunque uno sea mucho mayor.",
    pregunta: "La Tierra tiene 81 veces más masa que la Luna. ¿Cuánto tira la Luna de la Tierra?",
    opciones: [
      {
        texto: "81 veces menos",
        comentario:
          "La fuerza es la misma en los dos sentidos. Lo que cambia es el efecto: a la Tierra, con más masa, le cuesta más moverse.",
      },
      {
        texto: "Exactamente lo mismo",
        correcta: true,
        comentario: "Eso es. Misma fuerza, distinto efecto: la Luna se mueve mucho y la Tierra se tambalea un poco.",
      },
      {
        texto: "Nada, solo tira la grande",
        comentario: "Sí que tira: las mareas son, sobre todo, la Luna tirando de los océanos.",
      },
    ],
    experimento: { tipo: "fuerza", par: { masa1: 4, masa2: 1, distancia: 2 } },
    textoExperimento: "Pon masas de 4 y 1",
  },
};
