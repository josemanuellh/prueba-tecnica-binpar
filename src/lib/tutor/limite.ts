/**
 * Límite de peticiones por IP en memoria. En un despliegue con varias instancias
 * cada una lleva su cuenta: frena abusos casuales, no un ataque. El tope de
 * gasto de verdad se pone en la consola del proveedor.
 */
const VENTANA_MS = 10 * 60_000;
const MAXIMO = 30;
const visitas = new Map<string, number[]>();

export function permitirPeticion(ip: string, ahora = Date.now()): boolean {
  for (const [clave, marcas] of visitas) {
    if (ahora - marcas[marcas.length - 1] > VENTANA_MS) visitas.delete(clave);
  }
  const recientes = (visitas.get(ip) ?? []).filter((marca) => ahora - marca < VENTANA_MS);
  if (recientes.length >= MAXIMO) return false;
  visitas.set(ip, [...recientes, ahora]);
  return true;
}
