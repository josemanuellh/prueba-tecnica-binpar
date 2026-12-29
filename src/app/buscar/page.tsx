import type { Metadata } from "next";
import { z } from "zod";
import { Buscador } from "@/components/orbitas/Buscador";
import { MAPA } from "@/lib/orbitas/mapa";

export const metadata: Metadata = {
  title: "Buscar órbitas",
  description: "Un mapa de arranques de tres cuerpos para encontrar órbitas periódicas propias y compartirlas.",
};

const arranque = z.object({
  vx: z.coerce.number().min(0).max(MAPA.maximo),
  vy: z.coerce.number().min(0).max(MAPA.maximo),
  T: z.coerce.number().min(0.5).max(60).optional(),
});

export default async function PaginaBuscar({ searchParams }: PageProps<"/buscar">) {
  const enlace = arranque.safeParse(await searchParams);
  return <Buscador inicial={enlace.success ? enlace.data : undefined} />;
}
