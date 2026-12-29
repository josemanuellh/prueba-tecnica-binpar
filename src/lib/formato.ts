export function numero(valor: number, decimales = 2): string {
  return valor.toLocaleString("es-ES", { maximumFractionDigits: decimales });
}

/** Compara con la fuerza inicial en palabras: 0.25 es «La cuarta parte de la fuerza inicial.» */
export function compararFuerza(veces: number): string {
  if (veces === 1) return "La misma fuerza que al empezar.";
  if (veces === 2) return "El doble de fuerza que al empezar.";
  if (veces === 0.5) return "La mitad de la fuerza inicial.";
  if (veces === 0.25) return "La cuarta parte de la fuerza inicial.";
  return veces > 1 ? `${numero(veces)} veces la fuerza inicial.` : `Un ${numero(veces * 100, 0)} % de la fuerza inicial.`;
}

const SUPERINDICES = "⁰¹²³⁴⁵⁶⁷⁸⁹";

export function cientifico(valor: number): string {
  const [mantisa, exponente] = valor.toExponential(1).split("e");
  const n = Number(exponente);
  const digitos = [...String(Math.abs(n))].map((d) => SUPERINDICES[Number(d)]).join("");
  return `${mantisa.replace(".", ",")} × 10${n < 0 ? "⁻" : ""}${digitos}`;
}
