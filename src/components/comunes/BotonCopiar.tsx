"use client";

import { useState } from "react";

export function BotonCopiar() {
  const [estado, setEstado] = useState<"listo" | "copiado" | "error">("listo");

  async function copiar() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setEstado("copiado");
    } catch {
      setEstado("error");
    }
    setTimeout(() => setEstado("listo"), 2500);
  }

  const textos = { listo: "Copiar enlace", copiado: "Enlace copiado", error: "Cópialo de la barra" };
  return (
    <button type="button" className="boton" onClick={copiar}>
      <span aria-live="polite">{textos[estado]}</span>
    </button>
  );
}
