"use client";

import { createContext, use, useMemo, useRef, useState, type ReactNode } from "react";
import type { Familia } from "@/lib/orbitas/catalogo";

export interface Preferencias {
  familia: Familia | "todas";
  orden: "anio" | "periodo";
  animadas: boolean;
}

/** Dónde estaba la persona al abrir un detalle, para devolverla al mismo sitio. */
interface Posicion {
  scroll: number;
  slug: string;
}

interface ValorGaleria {
  preferencias: Preferencias;
  cambiar: (parte: Partial<Preferencias>) => void;
  recordarPosicion: (posicion: Posicion) => void;
  leerPosicion: () => Posicion | null;
}

const Contexto = createContext<ValorGaleria | null>(null);

export function ProveedorGaleria({ children }: { children: ReactNode }) {
  const [preferencias, setPreferencias] = useState<Preferencias>({ familia: "todas", orden: "anio", animadas: true });
  const posicion = useRef<Posicion | null>(null);
  const valor = useMemo<ValorGaleria>(
    () => ({
      preferencias,
      cambiar: (parte) => setPreferencias((p) => ({ ...p, ...parte })),
      recordarPosicion: (nueva) => {
        posicion.current = nueva;
      },
      leerPosicion: () => posicion.current,
    }),
    [preferencias],
  );
  return <Contexto value={valor}>{children}</Contexto>;
}

export function useGaleria(): ValorGaleria {
  const valor = use(Contexto);
  if (!valor) throw new Error("useGaleria necesita ProveedorGaleria");
  return valor;
}
