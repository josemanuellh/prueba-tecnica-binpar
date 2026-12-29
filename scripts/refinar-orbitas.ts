/**
 * Parte de los valores publicados (5 decimales) y los afina hasta que la órbita
 * cierra. El resultado está copiado en src/lib/orbitas/catalogo.ts.
 * Uso: npm run refinar
 */
import { refinar } from "../src/lib/fisica/busqueda.ts";
import { distanciaEstados, estadoDesdeVelocidad, simularTresCuerpos } from "../src/lib/fisica/tresCuerpos.ts";

const PUBLICADAS = {
  "figura-de-ocho": [0.347111, 0.532728, 6.324449],
  "butterfly-i": [0.30689, 0.12551, 6.2356],
  goggles: [0.0833, 0.12789, 10.4668],
  "moth-i": [0.46444, 0.39606, 14.8939],
  "yin-yang-i": [0.51394, 0.30474, 17.3284],
} as const;

for (const [slug, [vx, vy, periodo]] of Object.entries(PUBLICADAS)) {
  const inicial = estadoDesdeVelocidad(vx, vy);
  const { estados } = simularTresCuerpos(inicial, periodo, { muestras: 1, tolerancia: 1e-13 });
  const antes = distanciaEstados(estados[1], inicial);
  const r = refinar({ vx, vy, periodo, error: antes }, 1e-13);
  console.log(
    `${slug.padEnd(15)} vx=${r.vx.toFixed(12)} vy=${r.vy.toFixed(12)} T=${r.periodo.toFixed(12)}` +
      `  cierre: ${antes.toExponential(1)} -> ${r.error.toExponential(1)}`,
  );
}
