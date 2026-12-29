import { estadoDesdeVelocidad } from "../fisica/tresCuerpos.ts";

export type Familia = "clasica" | "2013";

export interface Orbita {
  slug: string;
  nombre: string;
  familia: Familia;
  anio: number;
  autoria: string;
  /** Una línea para la tarjeta. */
  resumen: string;
  /** Qué mirar mientras se mueve. */
  descripcion: string;
  inicial: readonly number[];
  periodo: number;
  fuente: { texto: string; url: string };
}

const SUVAKOV = {
  texto: "Šuvakov y Dmitrašinović, Physical Review Letters 110, 114301 (2013)",
  url: "https://arxiv.org/abs/1303.0181",
};

/**
 * Triángulo equilátero inscrito en un círculo de radio 1. La atracción de los
 * otros dos cuerpos suma 1/√3 hacia el centro, y de ahí salen v = 3^(-1/4) y
 * T = 2π·3^(1/4): es la única de las seis con solución exacta en papel.
 */
function lagrange(): { inicial: number[]; periodo: number } {
  const v = 3 ** -0.25;
  const angulos = [0, 1, 2].map((i) => Math.PI / 2 + (i * 2 * Math.PI) / 3);
  return {
    inicial: [
      ...angulos.flatMap((a) => [Math.cos(a), Math.sin(a)]),
      ...angulos.flatMap((a) => [-v * Math.sin(a), v * Math.cos(a)]),
    ],
    periodo: 2 * Math.PI * 3 ** 0.25,
  };
}

/**
 * Las velocidades y periodos numéricos parten de los publicados con 5 o 6
 * decimales y están afinados con `npm run refinar` hasta cerrar por debajo de 1e-10.
 */
export const ORBITAS: readonly Orbita[] = [
  {
    slug: "lagrange",
    nombre: "Lagrange",
    familia: "clasica",
    anio: 1772,
    autoria: "Joseph-Louis Lagrange",
    resumen: "Un triángulo equilátero que gira sin deformarse.",
    descripcion:
      "Cada cuerpo siente el tirón de los otros dos, y la suma apunta siempre al centro del triángulo. Por eso los tres recorren el mismo círculo a la misma velocidad. Es perfecta y frágil: con masas iguales, el menor empujón acaba rompiéndola.",
    ...lagrange(),
    fuente: {
      texto: "Lagrange, Essai sur le problème des trois corps (1772)",
      url: "https://es.wikipedia.org/wiki/Puntos_de_Lagrange",
    },
  },
  {
    slug: "figura-de-ocho",
    nombre: "Figura de ocho",
    familia: "clasica",
    anio: 1993,
    autoria: "Cristopher Moore; demostrada por Chenciner y Montgomery en 2000",
    resumen: "Tres cuerpos se persiguen por el mismo ocho.",
    descripcion:
      "Los tres pasan por los mismos puntos, uno detrás de otro, separados por un tercio de vuelta. Moore la encontró con ordenador y siete años después se demostró que existe de verdad. Dale un empujón pequeño: a diferencia de Lagrange, sigue bailando.",
    inicial: estadoDesdeVelocidad(0.34711688812, 0.532724945388),
    periodo: 6.325913982931,
    fuente: {
      texto: "Chenciner y Montgomery, Annals of Mathematics 152 (2000)",
      url: "https://arxiv.org/abs/math/0011268",
    },
  },
  {
    slug: "butterfly-i",
    nombre: "Butterfly I",
    familia: "2013",
    anio: 2013,
    autoria: "Milovan Šuvakov y Veljko Dmitrašinović",
    resumen: "Dos alas anchas y pasadas casi rozándose.",
    descripcion:
      "Fíjate en los cruces: cuando dos cuerpos casi se tocan, la distancia se hace mínima y la fuerza se dispara, así que salen lanzados. Es la ley del cuadrado de la distancia vista en un instante.",
    inicial: estadoDesdeVelocidad(0.30689342047, 0.125506567014),
    periodo: 6.234674838775,
    fuente: SUVAKOV,
  },
  {
    slug: "goggles",
    nombre: "Goggles",
    familia: "2013",
    anio: 2013,
    autoria: "Milovan Šuvakov y Veljko Dmitrašinović",
    resumen: "Arranca casi en reposo y dibuja unas gafas.",
    descripcion:
      "Es la que empieza más despacio de las cinco que parten de una línea recta. Los cuerpos caen casi de frente unos hacia otros y se esquivan por muy poco, primero a un lado y luego al otro. Ese margen tan pequeño la hace delicada: basta un empujón del 0,5 % para que se deshaga.",
    inicial: estadoDesdeVelocidad(0.08330007185, 0.127889255521),
    periodo: 10.464849525966,
    fuente: SUVAKOV,
  },
  {
    slug: "moth-i",
    nombre: "Moth I",
    familia: "2013",
    anio: 2013,
    autoria: "Milovan Šuvakov y Veljko Dmitrašinović",
    resumen: "Lazos entrelazados con forma de polilla.",
    descripcion:
      "Sigue un solo cuerpo con la mirada: su camino parece caprichoso, pero al terminar el periodo está exactamente donde empezó y con la misma velocidad. Eso, y no la forma, es lo que hace periódica a una órbita.",
    inicial: estadoDesdeVelocidad(0.464445172818, 0.396060014653),
    periodo: 14.894305175064,
    fuente: SUVAKOV,
  },
  {
    slug: "yin-yang-i",
    nombre: "Yin-Yang I",
    familia: "2013",
    anio: 2013,
    autoria: "Milovan Šuvakov y Veljko Dmitrašinović",
    resumen: "Dos mitades que se abrazan. La más larga de las seis.",
    descripcion:
      "Tarda casi el triple que Butterfly I en repetirse. El artículo da dos arranques distintos para ella, uno con periodo 17,33 y otro con 10,96; aquí se usa el primero.",
    inicial: estadoDesdeVelocidad(0.513938537462, 0.304735919347),
    periodo: 17.32883401881,
    fuente: SUVAKOV,
  },
];

export function buscarOrbita(slug: string): Orbita | undefined {
  return ORBITAS.find((orbita) => orbita.slug === slug);
}
