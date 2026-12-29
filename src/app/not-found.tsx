import Link from "next/link";

export default function NoEncontrada() {
  return (
    <div style={{ display: "grid", gap: "1rem", justifyItems: "start", padding: "4rem var(--margen)" }}>
      <h1>Esta página se ha salido de órbita</h1>
      <p>La dirección no existe o ha cambiado.</p>
      <Link className="boton" href="/galeria">Ir a la galería</Link>
    </div>
  );
}
