import localFont from "next/font/local";

/** Letras de los temas gourmet y rápida. No se precargan: el navegador las baja solo si el tema las usa. */
export const cormorant = localFont({
  src: [
    { path: "./cormorant.woff2", weight: "400 600", style: "normal" },
    { path: "./cormorant-italic.woff2", weight: "400 600", style: "italic" },
  ],
  variable: "--font-cormorant",
  display: "swap",
  preload: false,
  adjustFontFallback: "Times New Roman",
});
export const archivo = localFont({ src: "./archivo.woff2", weight: "600 900", variable: "--font-archivo", display: "swap", preload: false });
