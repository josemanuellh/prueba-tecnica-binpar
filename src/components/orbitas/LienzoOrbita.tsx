"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import type { Trayectoria } from "@/lib/fisica/integrador";
import { dibujar, encuadrar } from "./dibujo";
import estilos from "./LienzoOrbita.module.css";

interface Props {
  trayectoria: Trayectoria;
  /** Trayectoria que fija el encuadre, si no es la que se dibuja. */
  referencia?: Trayectoria;
  descripcion: string;
  reproduciendo: boolean;
  /** Multiplica la velocidad de reproducción. */
  ritmo?: number;
  recorrido?: boolean;
  enBucle?: boolean;
  seguir?: boolean;
  numerados?: boolean;
  /** Instante actual. Es un ref para no redibujar React sesenta veces por segundo. */
  reloj?: RefObject<number>;
  onFotograma?: (tiempo: number) => void;
}

/** Unidades de tiempo de la simulación por segundo real. */
const VELOCIDAD_BASE = 1.2;

export function LienzoOrbita({
  trayectoria,
  referencia,
  descripcion,
  reproduciendo,
  ritmo = 1,
  recorrido = true,
  enBucle = true,
  seguir = false,
  numerados = false,
  reloj,
  onFotograma,
}: Props) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const relojPropio = useRef(0);
  const tiempo = reloj ?? relojPropio;
  const encuadre = useMemo(() => encuadrar(referencia ?? trayectoria), [referencia, trayectoria]);

  useEffect(() => {
    const canvas = lienzo.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const duracion = (trayectoria.estados.length - 1) * trayectoria.dt;
    let visible = false;
    let peticion = 0;
    let anterior: number | null = null;
    let pintado = -1;

    function ajustar() {
      if (!canvas || !ctx) return;
      const densidad = Math.min(window.devicePixelRatio, 2);
      canvas.width = Math.round(canvas.clientWidth * densidad);
      canvas.height = Math.round(canvas.clientHeight * densidad);
      ctx.setTransform(densidad, 0, 0, densidad, 0, 0);
      pintado = -1;
    }

    function fotograma(ahora: number) {
      if (!canvas || !ctx) return;
      if (reproduciendo && anterior !== null) {
        // Al volver de otra pestaña el salto puede ser enorme: se limita.
        const delta = Math.min((ahora - anterior) / 1000, 0.1);
        tiempo.current = (tiempo.current + delta * VELOCIDAD_BASE * ritmo) % duracion;
      }
      anterior = ahora;
      if (tiempo.current !== pintado) {
        pintado = tiempo.current;
        dibujar(ctx, canvas.clientWidth, canvas.clientHeight, {
          trayectoria, encuadre, tiempo: pintado, recorrido, enBucle, seguir, numerados,
        });
        onFotograma?.(pintado);
      }
      peticion = requestAnimationFrame(fotograma);
    }

    const tamano = new ResizeObserver(ajustar);
    tamano.observe(canvas);
    // Fuera de pantalla no se gasta ni un fotograma.
    const vista = new IntersectionObserver(([entrada]) => {
      if (entrada.isIntersecting === visible) return;
      visible = entrada.isIntersecting;
      anterior = null;
      if (visible) peticion = requestAnimationFrame(fotograma);
      else cancelAnimationFrame(peticion);
    });
    vista.observe(canvas);
    return () => {
      cancelAnimationFrame(peticion);
      tamano.disconnect();
      vista.disconnect();
    };
  }, [trayectoria, encuadre, reproduciendo, ritmo, recorrido, enBucle, seguir, numerados, tiempo, onFotograma]);

  return <canvas ref={lienzo} className={estilos.lienzo} role="img" aria-label={descripcion} />;
}
