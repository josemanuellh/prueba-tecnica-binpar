import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { simularDisparo } from "../fisica/canon.ts";
import { fuerza, vecesInicial } from "../fisica/fuerza.ts";
import { numero } from "../formato.ts";
import { CONCEPTOS, FICHAS } from "../recorrido/conceptos.ts";
import { parSchema, velocidadSchema } from "./protocolo.ts";
import type { Emitir } from "./turno.ts";

const DESENLACES = { cae: "cae a la Tierra", orbita: "entra en órbita", escapa: "escapa" } as const;

/**
 * Las herramientas ejecutan en el servidor el mismo motor de física que usa la
 * pantalla. Así el modelo recibe el resultado verdadero antes de comentarlo, y
 * nunca tiene que calcular ni inventar un número.
 */
export function crearHerramientas(emitir: Emitir) {
  return [
    betaZodTool({
      name: "disparar_canon",
      description:
        "Dispara el cañón de Newton en la pantalla del usuario, en horizontal y desde 1000 km de altura. Devuelve qué le pasa a la bala.",
      inputSchema: z.object({ velocidad_km_s: velocidadSchema }),
      run: ({ velocidad_km_s: velocidad }) => {
        const disparo = simularDisparo(velocidad);
        emitir({
          tipo: "accion",
          accion: { tipo: "experimentar", experimento: { tipo: "disparo", velocidad } },
          resumen: `Disparo a ${numero(velocidad, 1)} km/s: ${DESENLACES[disparo.desenlace]}`,
        });
        return JSON.stringify({
          desenlace: disparo.desenlace,
          alcance_km: disparo.alcance && Math.round(disparo.alcance),
          altura_maxima_km: disparo.alturaMaxima && Math.round(disparo.alturaMaxima),
        });
      },
    }),
    betaZodTool({
      name: "ajustar_fuerza",
      description:
        "Coloca los dos cuerpos del laboratorio de fuerza en la pantalla del usuario. Devuelve la fuerza y cuántas veces es la de la posición inicial (masas 2 y 1, distancia 2).",
      inputSchema: parSchema,
      run: (par) => {
        const veces = vecesInicial(par);
        emitir({
          tipo: "accion",
          accion: { tipo: "experimentar", experimento: { tipo: "fuerza", par } },
          resumen: `Masas ${numero(par.masa1)} y ${numero(par.masa2)}, distancia ${numero(par.distancia)}`,
        });
        return JSON.stringify({ fuerza: fuerza(par), veces_la_inicial: veces });
      },
    }),
    betaZodTool({
      name: "valorar_concepto",
      description:
        "Anota en la pantalla lo que el usuario ha demostrado saber de un concepto. Úsala solo a partir de lo que ha escrito él, nunca de lo que le has explicado tú.",
      inputSchema: z.object({
        concepto: z.enum(CONCEPTOS),
        nivel: z
          .enum(["dudoso", "intuido", "demostrado"])
          .describe(
            "dudoso: hay un error de fondo. intuido: la idea está, pero incompleta o sin porqué. demostrado: lo explica bien con sus palabras.",
          ),
      }),
      run: ({ concepto, nivel }) => {
        emitir({
          tipo: "accion",
          accion: { tipo: "valorar", concepto, nivel },
          resumen: `${FICHAS[concepto].titulo}: ${nivel}`,
        });
        return "Anotado.";
      },
    }),
  ];
}
