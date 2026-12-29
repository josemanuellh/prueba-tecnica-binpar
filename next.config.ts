import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Servidor autónomo con lo justo: es lo que copia la imagen de Docker.
  output: "standalone",
};

export default nextConfig;
