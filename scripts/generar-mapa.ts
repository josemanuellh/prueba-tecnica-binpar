/**
 * Calcula, para una rejilla de velocidades iniciales, cuánto se acerca el sistema
 * a repetir su arranque. Se genera una vez y se sirve como fichero estático: es
 * igual para todo el mundo y no tiene sentido calcularlo en cada móvil.
 * Uso: npm run mapa
 */
import { writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { mejorRetorno } from "../src/lib/fisica/busqueda.ts";
import { MAPA } from "../src/lib/orbitas/mapa.ts";

const { lado, maximo } = MAPA;

function calcularFila(fila: number): Uint8Array {
  return Uint8Array.from({ length: lado }, (_, columna) => {
    const vx = ((columna + 0.5) / lado) * maximo;
    const vy = ((fila + 0.5) / lado) * maximo;
    const { error } = mejorRetorno(vx, vy, 1e-6, 6000);
    // Escala logarítmica: 255 = vuelve casi exacta (0,03), 0 = no vuelve (3 o más).
    const cercania = Math.log10(3 / Math.max(error, 0.03)) / 2;
    return Math.round(255 * Math.min(Math.max(cercania, 0), 1));
  });
}

if (isMainThread) {
  // Se deja la mitad de los núcleos libres para no bloquear el equipo.
  const hilos = Math.max(1, Math.floor(availableParallelism() / 2));
  const mapa = new Uint8Array(lado * lado);
  await Promise.all(
    Array.from(
      { length: hilos },
      (_, resto) =>
        new Promise<void>((resolver, rechazar) => {
          const hilo = new Worker(new URL(import.meta.url), { workerData: { resto, hilos } });
          hilo.on("message", ({ fila, datos }: { fila: number; datos: Uint8Array }) =>
            mapa.set(datos, fila * lado),
          );
          hilo.on("error", rechazar);
          hilo.on("exit", () => resolver());
        }),
    ),
  );
  writeFileSync(new URL("../public/mapa-orbitas.bin", import.meta.url), mapa);
  console.log(`Mapa de ${lado}×${lado} generado con ${hilos} hilos.`);
} else {
  const { resto, hilos } = workerData as { resto: number; hilos: number };
  for (let fila = resto; fila < lado; fila += hilos) {
    parentPort!.postMessage({ fila, datos: calcularFila(fila) });
  }
}
