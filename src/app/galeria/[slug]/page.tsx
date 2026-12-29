import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DetalleOrbita } from "@/components/orbitas/DetalleOrbita";
import { distanciaEstados, energia } from "@/lib/fisica/tresCuerpos";
import { cientifico, numero } from "@/lib/formato";
import { buscarOrbita, ORBITAS } from "@/lib/orbitas/catalogo";
import { trayectoriaDe } from "@/lib/orbitas/trayectorias";

export const dynamicParams = false;

export function generateStaticParams() {
  return ORBITAS.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/galeria/[slug]">): Promise<Metadata> {
  const orbita = buscarOrbita((await params).slug);
  return orbita ? { title: orbita.nombre, description: orbita.resumen } : {};
}

export default async function PaginaOrbita({ params }: PageProps<"/galeria/[slug]">) {
  const { slug } = await params;
  const orbita = buscarOrbita(slug);
  if (!orbita) notFound();

  const { estados } = trayectoriaDe(orbita);
  const final = estados[estados.length - 1];
  const energias = estados.map(energia);
  const v = orbita.inicial;
  const datos = [
    { nombre: "Descubierta", valor: `${orbita.anio}, ${orbita.autoria}` },
    { nombre: "Periodo", valor: numero(orbita.periodo, 6) },
    { nombre: "Energía", valor: numero(energias[0], 6) },
    ...[0, 1, 2].map((c) => ({
      nombre: `Cuerpo ${c + 1}`,
      valor: `posición (${numero(v[2 * c], 6)}; ${numero(v[2 * c + 1], 6)}), velocidad (${numero(v[2 * c + 6], 6)}; ${numero(v[2 * c + 7], 6)})`,
    })),
    { nombre: "Error al cerrar la vuelta", valor: cientifico(distanciaEstados(final, v)) },
    { nombre: "Variación de la energía", valor: cientifico(Math.max(...energias) - Math.min(...energias)) },
  ];

  const indice = ORBITAS.indexOf(orbita);
  const vecina = (salto: number) => {
    const { slug: destino, nombre } = ORBITAS[(indice + salto + ORBITAS.length) % ORBITAS.length];
    return { slug: destino, nombre };
  };
  // La clave reinicia los controles al saltar de una órbita a otra.
  return <DetalleOrbita key={slug} slug={slug} datos={datos} anterior={vecina(-1)} siguiente={vecina(1)} />;
}
