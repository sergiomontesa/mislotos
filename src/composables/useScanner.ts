/**
 * Composable para el escaneo de códigos de barras
 * Utiliza el plugin de Capacitor @capacitor/barcode-scanner
 */

import { ref, watch, onBeforeUnmount } from "vue";
import { Capacitor } from "@capacitor/core";
import {
  CapacitorBarcodeScanner,
  CapacitorBarcodeScannerCameraDirection,
  CapacitorBarcodeScannerTypeHint,
} from "@capacitor/barcode-scanner";
import type { Decimo, ResultadoScan } from "@/types/decimo";
import type { useDecimoStore } from "@/stores/decimoStore";

/**
 * Estados del scanner
 */
export type EstadoScanner = "inactivo" | "escaneando" | "exito" | "error";

/**
 * Opciones del scanner
 */
export interface OpcionesScanner {
  formats?: string[]; // Formatos a detectar (CODE_128, CODE_39, etc.)
  prompt?: string; // Texto de prompt personalizado
  resultDisplayDuration?: number; // Duración en ms para mostrar resultado
  keepOnTop?: boolean; // Mantener scanner arriba de otras apps
}

/**
 * Retornar estado y controladores del scanner
 */
export function useScanner() {
  const estado = ref<EstadoScanner>("inactivo");
  const ultimoResultado = ref<ResultadoScan | null>(null);

  /**
   * Verificar disponibilidad de cámara en el navegador/dispositivo
   */
  async function verificarPermisos(): Promise<boolean> {
    try {
      if (typeof navigator !== "undefined" && navigator.permissions?.query) {
        const status = await navigator.permissions.query({
          name: "camera" as PermissionName,
        });
        return status.state === "granted";
      }
      return true;
    } catch (error) {
      console.warn("No se pudieron consultar los permisos de cámara:", error);
      return false;
    }
  }

  /**
   * Iniciar el scanner de códigos de barras
   */
  async function iniciarScanner(opciones: OpcionesScanner = {}): Promise<ResultadoScan | null> {
    if (estado.value === "escaneando") {
      console.warn("El scanner ya está activo");
      return null;
    }

    try {
      estado.value = "escaneando";

      // En navegador web, comprobar contexto seguro y acceso real a la cámara antes de lanzar el plugin
      if (!Capacitor.isNativePlatform()) {
        if (typeof window !== "undefined" && (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)) {
          estado.value = "error";
          ultimoResultado.value = {
            success: false,
            error: "La cámara en el navegador requiere HTTPS o localhost (en red local HTTP el navegador la bloquea).",
          };
          return ultimoResultado.value;
        }

        try {
          const stream = await navigator.mediaDevices
            .getUserMedia({ video: { facingMode: { ideal: "environment" } } })
            .catch(() => navigator.mediaDevices.getUserMedia({ video: true }));
          stream.getTracks().forEach((track) => track.stop());
        } catch (camError) {
          estado.value = "error";
          const nombre = camError instanceof Error ? camError.name : "";
          const errorCamara =
            nombre === "NotAllowedError" || nombre === "PermissionDeniedError"
              ? "Permiso de cámara denegado en el navegador."
              : nombre === "NotFoundError" || nombre === "DevicesNotFoundError"
                ? "No se encontró ninguna cámara en este dispositivo."
                : "No se pudo abrir la cámara en el navegador.";
          ultimoResultado.value = { success: false, error: errorCamara };
          return ultimoResultado.value;
        }
      }

      // Usar el plugin oficial de Capacitor (soporta nativo y web)
      const scanResult = await CapacitorBarcodeScanner.scanBarcode({
        hint: CapacitorBarcodeScannerTypeHint.ALL,
        cameraDirection: CapacitorBarcodeScannerCameraDirection.BACK,
        scanInstructions: opciones.prompt || "Apunta la cámara al código de barras del décimo",
      });

      const resultado: ResultadoScan = scanResult.ScanResult
        ? { success: true, data: scanResult.ScanResult }
        : { success: false, error: "No se detectó código" };

      if (resultado.success) {
        estado.value = "exito";
        ultimoResultado.value = resultado;
        return resultado;
      } else {
        estado.value = "error";
        ultimoResultado.value = resultado;
        return ultimoResultado.value;
      }
    } catch (error) {
      // Limpiar diálogo web del plugin si quedó abierto tras un error de cámara
      const webDialog = document.getElementById("cap-os-barcode-scanner-container-dialog");
      if (webDialog) {
        webDialog.style.display = "none";
      }

      const mensaje = error instanceof Error ? error.message : "Error desconocido";
      // Si el usuario cerró el escáner manualmente, no tratarlo como error
      if (mensaje.toLowerCase().includes("cancelled")) {
        estado.value = "inactivo";
        ultimoResultado.value = { success: false };
        return ultimoResultado.value;
      }

      console.error("Error en el scanner:", error);
      estado.value = "error";
      ultimoResultado.value = {
        success: false,
        error: "No se pudo acceder a la cámara en este dispositivo.",
      };
      return ultimoResultado.value;
    }
  }

  /**
   * Detener el scanner
   */
  function detenerScanner(): void {
    estado.value = "inactivo";
    ultimoResultado.value = null;
  }

  /**
   * Solicitar escaneo mediante la web (fallback para navegador)
   */
  async function solicitarEscaneoWeb(opciones: OpcionesScanner): Promise<ResultadoScan> {
    return new Promise((resolve) => {
      // Crear un input temporal para trigger cámara
      const hiddenInput = document.createElement("input");
      hiddenInput.type = "file";
      hiddenInput.accept = "image/*";
      hiddenInput.style.display = "none";

      hiddenInput.onchange = (event: any) => {
        const file = event.target.files[0];
        if (!file) {
          resolve({ success: false, error: "No se seleccionó imagen" });
          return;
        }

        // Usar FileReader para leer el código de barras
        const reader = new FileReader();
        reader.onload = () => {
          // Simulación de lectura en modo fallback de archivo
          resolve({
            success: true,
            data: `CODIGO_SIMULADO_${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
          });
        };
        reader.readAsDataURL(file);
      };

      hiddenInput.click();

      // Timeout para evitar bloqueo
      setTimeout(() => {
        if (!ultimoResultado.value) {
          resolve({ success: false, error: "Usuario no respondió" });
        }
      }, opciones.resultDisplayDuration || 5000);
    });
  }

  /**
   * Formatear número de décimo a partir de código de barras.
   * Formato real de décimo SELAE/FNMT: "5102602152>0712501116" (20 dígitos con separador ">",
   * donde los 5 dígitos del décimo están tras ">" a partir de la posición 1, o en los índices 11..16).
   */
  function formatearDecimoDeCodigo(codigo: string): { numero: string; valido: boolean } {
    const codigoLimpio = codigo.replace(/\s+/g, "").trim();

    // Si incluye el separador ">" (ej. "5102602152>0712501116"), el número va tras ">" saltando el primer dígito
    if (codigoLimpio.includes(">")) {
      const parteDerecha = (codigoLimpio.split(">")[1] ?? "").replace(/\D/g, "");
      if (parteDerecha.length >= 6) {
        return { numero: parteDerecha.slice(1, 6), valido: true };
      }
      if (parteDerecha.length === 5) {
        return { numero: parteDerecha, valido: true };
      }
    }

    const digitosSolo = codigoLimpio.replace(/\D/g, "");

    // Código completo de 20 dígitos sin separador: posiciones 11..16 (ej. 5102602152 + 0 + 71250 + 1116)
    if (digitosSolo.length >= 16) {
      return { numero: digitosSolo.slice(11, 16), valido: true };
    }

    if (digitosSolo.length >= 4 && digitosSolo.length <= 5) {
      const numero = digitosSolo.padStart(5, "0").slice(0, 5);
      return { numero, valido: true };
    }

    if (digitosSolo.length > 5) {
      return { numero: digitosSolo.slice(0, 5), valido: true };
    }

    return { numero: "", valido: false };
  }

  /**
   * Procesar el resultado del escaneo y añadir décimo a la store
   */
  async function procesarResultado(
    decimoStore: ReturnType<typeof useDecimoStore>,
    opciones: { descripcion?: string; apuesta: number },
  ): Promise<Decimo | null> {
    if (!ultimoResultado.value?.success) {
      console.error("No hay resultado de escaneo");
      return null;
    }

    const codigo = ultimoResultado.value.data as string;
    const { numero, valido } = formatearDecimoDeCodigo(codigo);

    if (!valido) {
      // Mostrar error al usuario
      // navigator.notification.alert ?
      //   navigator.notification.alert('Código de barras no reconocido como décimo') :
      //   alert('Código de barras no reconocido como décimo');
      alert("Código de barras no reconocido como décimo");
      return null;
    }

    // Crear y guardar el décimo en el store
    const nuevoDecimo = {
      codigoBarras: codigo,
      numero,
      apuesta: opciones.apuesta,
      descripcion: opciones.descripcion || `Décimo escaneado: ${numero}`,
      fechaCompra: new Date(),
      ganador: false,
    };

    const id = decimoStore.anyadirDecimo(nuevoDecimo);

    // Reiniciar estado
    estado.value = "inactivo";
    ultimoResultado.value = null;

    return decimoStore.todosLosDecimos.find((d) => d.id === id) ?? null;
  }

  // Watchers
  watch(estado, (value) => {
    if (value === "inactivo") {
      // Limpiar timeout al detener
    }
  });

  onBeforeUnmount(() => {
    detenerScanner();
  });

  return {
    // State
    estado,
    ultimoResultado,

    // Actions
    verificarPermisos,
    iniciarScanner,
    detenerScanner,
    procesarResultado,
    formatearDecimoDeCodigo,
    solicitarEscaneoWeb,
  };
}
