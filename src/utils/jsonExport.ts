/**
 * Utilidades para exportar archivos JSON (descarga en navegador o compartir/portapapeles en Android)
 * y copiar texto al portapapeles.
 */

import { Capacitor } from "@capacitor/core";

export interface ResultadoExportacionJson {
  nombre: string;
  ubicacion: string;
  metodo: "compartido" | "portapapeles" | "descarga";
}

export interface OpcionesExportacionJson {
  contenido: string;
  nombreArchivo: string;
  tituloCompartir: string;
}

/**
 * Exporta un contenido JSON como archivo descargable en web o mediante menú nativo / portapapeles en Android.
 */
export async function exportarArchivoJson({
  contenido,
  nombreArchivo,
  tituloCompartir,
}: OpcionesExportacionJson): Promise<ResultadoExportacionJson> {
  // En Android nativo (WebView), las descargas blob: no siempre se guardan en Descargas;
  // intentar compartir con el menú nativo o copiar al portapapeles.
  if (Capacitor.isNativePlatform()) {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        const archivo = new File([contenido], nombreArchivo, { type: "application/json" });
        await navigator.share({
          title: tituloCompartir,
          files: [archivo],
        });
        return {
          nombre: nombreArchivo,
          ubicacion: "Guardado/compartido desde el menú de Android",
          metodo: "compartido",
        };
      } catch {
        // Si el usuario cancela o el dispositivo no soporta files en share, copiar al portapapeles
      }
    }

    await navigator.clipboard.writeText(contenido);
    return {
      nombre: nombreArchivo,
      ubicacion: "Portapapeles del dispositivo (Android)",
      metodo: "portapapeles",
    };
  }

  const blob = new Blob([contenido], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const ubicacion = "Carpeta Descargas (Downloads) de tu navegador/dispositivo";

  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombreArchivo;
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
  URL.revokeObjectURL(url);

  return {
    nombre: nombreArchivo,
    ubicacion,
    metodo: "descarga",
  };
}

/**
 * Copia un texto JSON al portapapeles del sistema.
 */
export async function copiarTextoAlPortapapeles(contenido: string): Promise<void> {
  await navigator.clipboard.writeText(contenido);
}
