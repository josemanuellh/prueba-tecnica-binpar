import { refinar, type Candidata } from "@/lib/fisica/busqueda";

// Afinar puede tardar un par de segundos: fuera del hilo principal no congela la página.
self.onmessage = ({ data }: MessageEvent<Candidata>) => self.postMessage(refinar(data));
