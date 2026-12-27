import localFont from "next/font/local";

/**
 * Texto: Manrope (la misma de la tienda). Títulos según el tema: Fraunces (casual y café),
 * Cormorant Garamond (gourmet) y Archivo (rápida). Solo se precargan las del tema por defecto.
 *
 * Letras del sitio, guardadas en el proyecto para que compilar no dependa de Google Fonts.
 * Son archivos variables con el juego «latin» de Google Fonts (cubre español e inglés), con licencia
 * SIL Open Font License 1.1. Los créditos están en LICENCIAS.md.
 */
export const manrope = localFont({ src: "./manrope.woff2", weight: "200 800", variable: "--font-manrope", display: "swap" });
export const fraunces = localFont({ src: "./fraunces.woff2", weight: "100 900", variable: "--font-fraunces", display: "swap", adjustFontFallback: "Times New Roman" });
