# Caída perpetua

Una web que enseña la ley de gravitación universal con una sola idea como hilo: **una órbita es una caída que nunca termina**.

- **Aprender** (`/`): el cañón de Newton, un laboratorio de fuerza y un tutor con modelo de lenguaje que maneja los dos.
- **Galería** (`/galeria`): Lagrange, figura de ocho, Butterfly I, Goggles, Moth I y Yin-Yang I, simuladas en directo.
- **Buscar órbitas** (`/buscar`): un mapa de arranques para encontrar órbitas propias y compartirlas por enlace.

**Versión desplegada:** pendiente de publicar.

## Ejecutarla

Con Docker, un solo comando (después, <http://localhost:3000>):

```bash
docker compose up --build
```

Sin Docker hace falta Node 22.18 o posterior:

```bash
npm install
npm run dev
```

### Variables de entorno

| Variable | Obligatoria | Para qué |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | No | Activa el tutor con Claude. Se crea en <https://platform.claude.com>. |
| `ANTHROPIC_MODEL` | No | Cambia el modelo de Claude. Por defecto, `claude-opus-5-6`. |
| `GEMINI_API_KEY` | No | Activa el tutor con Gemini. Se crea en <https://aistudio.google.com/apikey>. |
| `GEMINI_MODEL` | No | Cambia el modelo de Gemini. Por defecto, `gemini-helium`; si está saturado, contesta `gemini-3.5-flash-lite`. |

Basta una de las dos claves. Con las dos se usa Anthropic.

Gemini tiene un nivel gratuito, pensado aquí para probar en local. Las [condiciones de Google](https://ai.google.dev/gemini-api/terms) exigen el nivel de pago si la aplicación se ofrece a usuarios del Espacio Económico Europeo, Suiza o Reino Unido.

Copia `.env.example` como `.env`: lo leen tanto Docker Compose como Next.js. En Vercel se añaden en *Settings → Environment Variables*.

**Sin clave la aplicación funciona en modo reducido** y lo dice en el panel: los laboratorios, las preguntas corregidas, la galería y el buscador siguen activos; solo falta la conversación.

### Otros comandos

| Comando | Qué hace |
| --- | --- |
| `npm test` | Tests de física, recorrido y API del tutor |
| `npm run typecheck` / `npm run lint` | Tipos y estilo |
| `npm run refinar` | Recalcula las condiciones iniciales de las órbitas |
| `npm run mapa` | Regenera el mapa del buscador |

En Windows, abre la terminal en `D:\…` y no en `d:\…`: con la unidad en minúscula, Vitest no encuentra los tests.

## Decisiones técnicas

### El modelo conduce, la física calcula

El tutor tiene tres herramientas: disparar el cañón, colocar los cuerpos y anotar lo que has demostrado saber. Se ejecutan en el servidor con **el mismo código de física que usa la pantalla**, así que el modelo recibe el resultado real antes de comentarlo y no necesita inventar cifras. Cada acción viaja al navegador y entra por el mismo *reducer* que los botones.

*Coste:* la API procesa cada experimento como un turno más, con algo más de espera y de gasto.

### Acertar no es demostrar

Una pregunta con opciones solo llega a «intuido», porque puede ser suerte. A «demostrado» se llega explicándolo con palabras propias, que es justo lo que un modelo de lenguaje sabe valorar y unas reglas no. El siguiente reto sale de ese perfil: primero las dudas, luego lo que falta por ver.

### Las condiciones iniciales publicadas no bastaban

El [artículo de 2013](https://arxiv.org/abs/1303.0181) da las velocidades con 5 decimales. Con ellas, las órbitas no cierran del todo: el error tras una vuelta ronda 10⁻³. `npm run refinar` las ajusta por mínimos cuadrados (Levenberg-Marquardt) hasta dejarlo por debajo de 10⁻¹⁰. [Otro artículo](https://arxiv.org/abs/1312.6796) ya había señalado esa falta de precisión. Un test comprueba que las seis cierran, que el periodo es el mínimo y que se conserva la energía.

### Integrar una vuelta y repetirla

El integrador es un Dormand-Prince 5(4) de paso adaptativo, escrito aquí: los cuerpos pasan muy cerca y un paso fijo pagaría siempre el peor caso. Se integra una vuelta y se reproduce en bucle, lo que da una barra de tiempo inmediata y evita acumular error.

*Coste:* el bucle escondería la inestabilidad real. Por eso existe el «empujón», que integra doce vueltas seguidas sin trampa y dice si la figura aguanta.

### El buscador

Cinco de las seis órbitas parten de la misma línea recta y solo cambian dos números, así que caben en un plano. El mapa está precalculado (40 KB) porque es igual para todos. El afinado usa el mismo código que `npm run refinar`, en un Web Worker para no bloquear la página.

### Next.js y dependencias

- La portada se genera en cada visita para leer la clave al arrancar y no al compilar: la misma imagen de Docker sirve con tutor y sin él. La galería y los detalles son estáticos.
- El estado de la galería (filtro, orden, animación, scroll y foco) vive en `galeria/layout.tsx`, que no se desmonta al entrar en un detalle.
- El tutor habla con Anthropic o con Gemini. Los dos comparten prompt, herramientas y validación; cada uno tiene su archivo (`anthropic.ts`, `gemini.ts`) para traducir el formato de su API.
- En producción solo hay dos dependencias además de Next y React: el SDK de Anthropic y Zod. A Gemini se le llama por HTTP, porque solo hace falta una petición y su SDK ocupa 14 MB. Con tan pocos componentes, una librería de estado, de gráficos o de UI sumaba más de lo que ahorraba.
- El diseño imita las placas fotográficas de observatorio: negativo, con astros negros y anotaciones a lápiz de color. Los cuerpos llevan número en el detalle para no depender del color.

## Estructura

```
src/lib/fisica      Integrador, tres cuerpos, búsqueda, cañón y ley de fuerza. Sin React.
src/lib/orbitas     Catálogo de las seis, trayectorias y datos del mapa.
src/lib/recorrido   Conceptos, preguntas y reducer de la parte A.
src/lib/tutor       Contrato con el navegador, prompt, herramientas y llamada al modelo.
src/components      Interfaz, por secciones.
scripts             Cálculos que se hacen una vez.
```

## Límites conocidos

- El límite de peticiones al tutor (30 cada 10 minutos por IP) está en memoria. Con varias instancias cada una lleva su cuenta: conviene fijar además un tope de gasto en la consola del proveedor.
- El progreso y la conversación no se guardan: se pierden al recargar o al cambiar de sección.
- «Aguanta» quiere decir que en doce vueltas ningún cuerpo se aleja de la figura. Es una prueba numérica, no una demostración de estabilidad.
- El buscador solo explora masas iguales, esa línea de salida y periodos de hasta 20. Muchos puntos no llegan a ninguna órbita, y la web lo dice.
- Los tests del tutor imitan las respuestas de las dos API: no hacen llamadas reales a ningún modelo.

## Uso de IA

El proyecto se ha desarrollado con Claude Code: código, textos y tests.

## Fuentes

- M. Šuvakov y V. Dmitrašinović, *Three Classes of Newtonian Three-Body Planar Periodic Orbits*, PRL 110, 114301 (2013). [arXiv:1303.0181](https://arxiv.org/abs/1303.0181)
- X. Li y S. Liao, comentario sobre el artículo anterior. [arXiv:1312.6796](https://arxiv.org/abs/1312.6796)
- A. Chenciner y R. Montgomery, *A remarkable periodic solution of the three-body problem in the case of equal masses*, Annals of Mathematics 152 (2000). [arXiv:math/0011268](https://arxiv.org/abs/math/0011268)
