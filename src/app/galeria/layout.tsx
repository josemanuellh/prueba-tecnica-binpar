import { ProveedorGaleria } from "@/components/orbitas/EstadoGaleria";

/** Este layout no se desmonta al ir a un detalle y volver: aquí vive el estado de la galería. */
export default function LayoutGaleria({ children }: { children: React.ReactNode }) {
  return <ProveedorGaleria>{children}</ProveedorGaleria>;
}
