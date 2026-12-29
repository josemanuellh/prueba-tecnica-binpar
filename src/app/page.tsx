import { connection } from "next/server";
import { Recorrido } from "@/components/recorrido/Recorrido";
import { tutorDisponible } from "@/lib/tutor/conversar";

export default async function PaginaAprender() {
  // La clave se lee en cada visita y no al compilar: la imagen de Docker es la
  // misma con tutor y sin él.
  await connection();
  return <Recorrido tutorDisponible={tutorDisponible()} />;
}
