"use client";

import Link from "next/link";
import { useCallback, useReducer } from "react";
import type { Experimento } from "@/lib/recorrido/conceptos";
import { ESTADO_INICIAL, reducirRecorrido, type AccionRecorrido } from "@/lib/recorrido/estado";
import { Canon } from "./Canon";
import { LaboratorioFuerza } from "./LaboratorioFuerza";
import { Pregunta } from "./Pregunta";
import { Tutor } from "./Tutor";
import estilos from "./Recorrido.module.css";

const LABORATORIO = { disparo: "canon", fuerza: "fuerza" } as const;

function mostrarLaboratorio(tipo: Experimento["tipo"]) {
  document.getElementById(LABORATORIO[tipo])?.scrollIntoView({ block: "start", behavior: "smooth" });
}

export function Recorrido({ tutorDisponible }: { tutorDisponible: boolean }) {
  const [estado, despachar] = useReducer(reducirRecorrido, ESTADO_INICIAL);

  const probar = useCallback((experimento: Experimento) => {
    despachar({ tipo: "experimentar", experimento });
    mostrarLaboratorio(experimento.tipo);
  }, []);

  // El tutor usa las mismas acciones que los botones: no tiene un camino aparte.
  const alActuarTutor = useCallback(
    (accion: AccionRecorrido) => (accion.tipo === "experimentar" ? probar(accion.experimento) : despachar(accion)),
    [probar],
  );

  const responder = useCallback(
    (respuesta: Omit<Extract<AccionRecorrido, { tipo: "responder" }>, "tipo">) =>
      despachar({ tipo: "responder", ...respuesta }),
    [],
  );
  const pregunta = { respuestas: estado.respuestas, onResponder: responder, onProbar: probar };

  return (
    <div className={estilos.pagina}>
      <div className={estilos.contenido}>
        <section className={estilos.seccion}>
          <h1>La Luna se está cayendo ahora mismo</h1>
          <p className={estilos.entradilla}>
            Cada segundo se desvía algo más de un milímetro hacia nosotros. Lleva miles de millones de años cayendo y
            no llega nunca. Para entender por qué, sube un cañón a mil kilómetros de altura y dispara.
          </p>
          <Canon velocidad={estado.velocidad} disparos={estado.disparos} despachar={despachar} />
          <Pregunta concepto="orbita" {...pregunta} />
          <p>
            Este experimento lo imaginó Newton. Su idea fue que la manzana que cae y la Luna que gira obedecen a lo
            mismo: <strong>una órbita es una caída que nunca termina</strong>.
          </p>
        </section>

        <section className={estilos.seccion}>
          <h2>Todo tira de todo, y se puede calcular cuánto</h2>
          <p>
            Dos cosas cualesquiera se atraen. La fuerza crece con las masas y se debilita con la distancia. Antes de
            mover nada, apuesta por una respuesta; después compruébala en el laboratorio.
          </p>
          <Pregunta concepto="distancia" {...pregunta} />
          <Pregunta concepto="masas" {...pregunta} />
          <LaboratorioFuerza par={estado.par} onCambio={(par) => despachar({ tipo: "experimentar", experimento: { tipo: "fuerza", par } })} />
          <Pregunta concepto="reciprocidad" {...pregunta} />
          <p>
            En la ley completa hay un número más, <strong>G</strong>, que es minúsculo. Por eso dos personas a un metro
            se atraen con unas tres diezmillonésimas de newton, mucho menos de lo que pesa un mosquito. Hace falta un
            planeta entero para notarlo.
          </p>
        </section>

        <section className={estilos.seccion}>
          <h2>Con dos cuerpos sabemos el futuro. Con tres, casi nunca</h2>
          <p>
            La Tierra y la Luna repiten su camino. Añade un tercer cuerpo y la misma ley produce movimientos que
            ninguna fórmula general resume. Aun así, hay arranques muy concretos que se repiten para siempre.
          </p>
          <div className={estilos.enlaces}>
            <Link href="/galeria" className="boton" data-principal>Ver las seis órbitas</Link>
            <Link href="/buscar" className="boton">Buscar una propia</Link>
          </div>
        </section>
      </div>
      <Tutor disponible={tutorDisponible} estado={estado} onAccion={alActuarTutor} onProbar={probar} />
    </div>
  );
}
