/**
 * Composable compartido para comprobar automáticamente o bajo demanda
 * los premios de los décimos frente al JSON definido en OBTEN_DATOS_LOTERIA.md.
 * Soporta: premios principales, aproximaciones, terminaciones, centenas, pedrea, reintegro.
 */

import { computed, ref } from "vue";
import { Capacitor } from "@capacitor/core";
import { useDecimoStore } from "@/stores/decimoStore";
import { useLoteriaService, type PremioData } from "@/services/loteriaService";
import { useToast } from "@/composables/useToast";
import { formatearImporte, redondearImporte } from "@/utils/moneda";
import type { TipoPremio, PremioReferencia } from "@/types/decimo";

const comprobando = ref(false);
const ultimaComprobacion = ref<Date | null>(null);
const ultimoError = ref<string | null>(null);
const estadoSorteo = ref<string | null>(null);
const yaInicializado = ref(false);
let temporizador: ReturnType<typeof setInterval> | null = null;

const STORAGE_KEY_PREMIOS = "mislotos:premios_cargados";

const loteriaService = useLoteriaService();

function guardarPremiosEnStorage(datos: PremioData, fecha: Date): void {
  try {
    localStorage.setItem(
      STORAGE_KEY_PREMIOS,
      JSON.stringify({
        datos,
        fecha: fecha.toISOString(),
      }),
    );
  } catch {
    // Ignorar errores de cuota en localStorage
  }
}

function leerPremiosDeStorage(): { datos: PremioData; fecha: Date } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PREMIOS);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { datos?: unknown; fecha?: unknown };
    if (typeof parsed.datos !== "object" || parsed.datos === null || Array.isArray(parsed.datos)) {
      return null;
    }
    const fecha = typeof parsed.fecha === "string" ? new Date(parsed.fecha) : new Date();
    return {
      datos: parsed.datos as PremioData,
      fecha: Number.isNaN(fecha.getTime()) ? new Date() : fecha,
    };
  } catch {
    return null;
  }
}

function limpiarPremiosDeStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY_PREMIOS);
  } catch {
    // Ignorar errores de acceso a localStorage
  }
}
const archivosConfigJson = import.meta.glob("../config/*.json", { eager: true }) as Record<string, { default: unknown }>;

export interface PremioItem {
  numero: string;
  importeBillete: number;
  importeDecimo: number;
  categoria: string;
  tipoPremio: TipoPremio | null;
  premioReferencia: PremioReferencia | null;
}

/**
 * Calcula el premio correspondiente a un décimo en función del premio por billete (200 €).
 */
function calcularPremioProporcional(premioBilleteTexto: string | null, apuesta: number): number {
  if (!premioBilleteTexto) return 0;
  const limpio = premioBilleteTexto.replace(/[^\d.,]/g, "").replace(",", ".");
  const premioBillete = Number.parseFloat(limpio);
  if (!Number.isFinite(premioBillete) || premioBillete <= 0) {
    return 0;
  }
  return redondearImporte((premioBillete / 200) * apuesta);
}

/**
 * Parsea las variables de entorno VITE_LOTERIA_FAKE_PREMIO_* y VITE_LOTERIA_FAKE_PREMIOS.
 * Admite pares "numero:premio", múltiples variables VITE_LOTERIA_FAKE_PREMIO_NNNNN=numero:premio
 * o incluso VITE_LOTERIA_FAKE_PREMIO_71250=4000000.
 */
function parsearPremiosFakeEnv(env: Record<string, unknown>): PremioData | null {
  const resultado: PremioData = { status: "4" };
  let encontrados = 0;

  const agregarPar = (numRaw: string, premioRaw: string) => {
    const numero = numRaw.replace(/\D/g, "").padStart(5, "0").slice(0, 5);
    const premio = premioRaw.trim();
    if (numero.length === 5 && premio) {
      resultado[numero] = premio;
      encontrados += 1;
    }
  };

  const listaRaw = typeof env.VITE_LOTERIA_FAKE_PREMIOS === "string" ? env.VITE_LOTERIA_FAKE_PREMIOS.trim() : "";
  if (listaRaw.startsWith("{")) {
    try {
      const parsed = JSON.parse(listaRaw) as Record<string, unknown>;
      for (const [clave, valor] of Object.entries(parsed)) {
        if (clave === "status" && (typeof valor === "string" || typeof valor === "number")) {
          resultado.status = String(valor);
          continue;
        }
        if (typeof valor === "string" || typeof valor === "number") {
          agregarPar(clave, String(valor));
        }
      }
    } catch {
      // Ignorar JSON inválido en VITE_LOTERIA_FAKE_PREMIOS
    }
  } else if (listaRaw) {
    for (const entrada of listaRaw.split(",")) {
      const [numRaw, premioRaw] = entrada.split(":").map((s) => s.trim());
      if (numRaw && premioRaw) {
        agregarPar(numRaw, premioRaw);
      }
    }
  }

  for (const [clave, valor] of Object.entries(env)) {
    if (!clave.startsWith("VITE_LOTERIA_FAKE_PREMIO_") || typeof valor !== "string") {
      continue;
    }
    const texto = valor.trim();
    if (!texto) continue;

    if (texto.includes(":")) {
      const [numRaw, premioRaw] = texto.split(":").map((s) => s.trim());
      if (numRaw && premioRaw) {
        agregarPar(numRaw, premioRaw);
      }
    } else {
      const sufijo = clave.slice("VITE_LOTERIA_FAKE_PREMIO_".length);
      if (/^\d{1,5}$/.test(sufijo)) {
        agregarPar(sufijo, texto);
      }
    }
  }

  return encontrados > 0 ? resultado : null;
}

/**
 * Comprueba si una variable de entorno booleana está activada.
 */
function esFlagEnvActivado(raw: unknown): boolean {
  if (typeof raw !== "string") {
    return false;
  }
  return ["true", "1", "si", "sí", "yes"].includes(raw.trim().toLowerCase());
}

/**
 * Busca el contenido de un fichero JSON en `src/config/` a partir del nombre indicado en `.env`.
 */
function buscarContenidoConfigJson(nombreArchivoRaw: unknown): unknown | null {
  if (typeof nombreArchivoRaw !== "string") return null;
  const limpio = nombreArchivoRaw.trim();
  if (!limpio) return null;

  const base = limpio.split(/[\\/]/).pop()?.trim() ?? "";
  if (!base) return null;

  const candidatos = base.toLowerCase().endsWith(".json") ? [base] : [base, `${base}.json`];
  for (const [ruta, modulo] of Object.entries(archivosConfigJson)) {
    const archivoRuta = ruta.split("/").pop() ?? "";
    if (candidatos.some((c) => archivoRuta.toLowerCase() === c.toLowerCase())) {
      return modulo?.default ?? null;
    }
  }

  return null;
}

/**
 * Normaliza y valida un objeto JSON de premios (formato exportado por MisLotos o PremioData plano).
 */
function normalizarObjetoPremios(parsed: unknown): {
  nuevoStatus: string;
  entradasValidas: Record<string, string>;
  importados: number;
  omitidos: number;
} {
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("El archivo no contiene un objeto JSON válido de premios.");
  }

  const raiz = parsed as Record<string, unknown>;
  const diccionarioCrudo =
    typeof raiz.premios === "object" && raiz.premios !== null && !Array.isArray(raiz.premios)
      ? (raiz.premios as Record<string, unknown>)
      : raiz;

  let nuevoStatus =
    typeof diccionarioCrudo.status === "string" || typeof diccionarioCrudo.status === "number"
      ? String(diccionarioCrudo.status)
      : typeof raiz.estadoSorteo === "string" || typeof raiz.estadoSorteo === "number"
        ? String(raiz.estadoSorteo)
        : "4";

  const entradasValidas: Record<string, string> = {};
  let importados = 0;
  let omitidos = 0;

  for (const [clave, valor] of Object.entries(diccionarioCrudo)) {
    if (clave === "status") {
      if (typeof valor === "string" || typeof valor === "number") {
        nuevoStatus = String(valor);
      }
      continue;
    }

    const matchClave = clave.trim().match(/^(\d{1,5})([actrACTR]?)$/);
    if (!matchClave) {
      omitidos += 1;
      continue;
    }

    const numeroNormalizado = matchClave[1].padStart(5, "0");
    const sufijo = matchClave[2].toLowerCase();
    const claveNormalizada = `${numeroNormalizado}${sufijo}`;

    // Soportar esquema v2: objeto enriquecido { importeBillete, categoria, ... }
    if (typeof valor === "object" && valor !== null && !Array.isArray(valor)) {
      const detalle = valor as Record<string, unknown>;
      const importeBillete =
        typeof detalle.importeBillete === "number" ? detalle.importeBillete : Number.parseFloat(String(detalle.importeBillete ?? ""));

      if (!Number.isFinite(importeBillete) || importeBillete <= 0) {
        omitidos += 1;
        continue;
      }

      const categoria = typeof detalle.categoria === "string" ? detalle.categoria.trim() : "";
      const importeEntero = Math.round(importeBillete);
      entradasValidas[claveNormalizada] = categoria ? `${importeEntero}|${categoria}` : String(importeEntero);
      importados += 1;
      continue;
    }

    const valorTexto = typeof valor === "string" ? valor.trim() : typeof valor === "number" && Number.isFinite(valor) ? String(valor) : "";
    if (!valorTexto) {
      omitidos += 1;
      continue;
    }

    const parteImporte = valorTexto
      .split("|")[0]
      ?.replace(/[^\d.,]/g, "")
      .replace(",", ".");
    const importeNumerico = Number.parseFloat(parteImporte ?? "");
    if (!Number.isFinite(importeNumerico) || importeNumerico <= 0) {
      omitidos += 1;
      continue;
    }

    entradasValidas[claveNormalizada] = valorTexto;
    importados += 1;
  }

  return { nuevoStatus, entradasValidas, importados, omitidos };
}

/**
 * Composable de comprobación de premios con estado singleton.
 */
export function useComprobadorPremios() {
  const decimoStore = useDecimoStore();
  const toast = useToast();
  const sorteoFinalizado = computed(() => esFlagEnvActivado(import.meta.env.VITE_LOTERIA_SORTEO_FINALIZADO));
  const importarPremiosHabilitado = computed(() => esFlagEnvActivado(import.meta.env.VITE_LOTERIA_PERMITIR_IMPORTAR_PREMIOS));

  /**
   * Recalcula los premios de todos los décimos actuales frente a los datos cargados en memoria.
   * Devuelve el número de décimos premiados y el importe total acumulado.
   */
  const recalcularPremiosDecimos = (): { totalPremiados: number; totalPremioAcumulado: number } => {
    for (const decimo of decimoStore.todosLosDecimos) {
      decimoStore.actualizarDecimo(decimo.id, {
        ganador: false,
        premio: undefined,
        categoriaPremio: undefined,
        tipoPremio: undefined,
        premioReferencia: undefined,
      });
    }

    let totalPremiados = 0;
    let totalPremioAcumulado = 0;

    for (const decimo of decimoStore.todosLosDecimos) {
      const resultado = loteriaService.verificarPremio(decimo.numero);
      if (resultado.esPremiado) {
        const premioDecimo = calcularPremioProporcional(resultado.premio, decimo.apuesta);
        totalPremiados += 1;
        totalPremioAcumulado = redondearImporte(totalPremioAcumulado + premioDecimo);

        decimoStore.actualizarDecimo(decimo.id, {
          ganador: true,
          premio: premioDecimo,
          categoriaPremio: resultado.categoria || undefined,
          tipoPremio: resultado.tipoPremio || undefined,
          premioReferencia: resultado.premioReferencia || undefined,
        });
      }
    }

    return { totalPremiados, totalPremioAcumulado };
  };

  /**
   * Carga los premios desde el fichero JSON indicado en `VITE_LOTERIA_PREMIOS_JSON_FILE` dentro de `src/config/`.
   * Devuelve `true` si el fichero existe y contiene premios válidos.
   */
  const cargarPremiosDesdeConfigJson = (): boolean => {
    const contenido = buscarContenidoConfigJson(import.meta.env.VITE_LOTERIA_PREMIOS_JSON_FILE);
    if (!contenido) {
      return false;
    }

    try {
      const { nuevoStatus, entradasValidas, importados } = normalizarObjetoPremios(contenido);
      if (importados === 0) {
        return false;
      }

      const datosFinales: PremioData = {
        status: nuevoStatus,
        ...entradasValidas,
      };

      loteriaService.cargarPremiosDesdeObjeto(datosFinales);
      estadoSorteo.value = datosFinales.status || null;
      ultimaComprobacion.value = new Date();
      ultimoError.value = null;
      yaInicializado.value = true;
      recalcularPremiosDecimos();
      return true;
    } catch {
      return false;
    }
  };

  /**
   * Descarga el JSON de premios y actualiza todos los décimos del usuario.
   */
  const comprobarAhora = async (manual = true): Promise<boolean> => {
    if (sorteoFinalizado.value) {
      const cargadoDesdeFichero = cargarPremiosDesdeConfigJson();
      if (cargadoDesdeFichero) {
        if (manual) {
          toast.info("Premios cargados", "Se han cargado los premios guardados del sorteo finalizado.");
        }
        return true;
      }
      if (manual) {
        toast.info("Sorteo finalizado", "El refresco de premios está deshabilitado porque el sorteo ya ha terminado.");
      }
      return false;
    }

    if (comprobando.value) {
      return false;
    }

    const fuente = decimoStore.configuracion.fuentePremios ?? "pablo";
    const url = decimoStore.configuracion.urlPremios?.trim();
    if (fuente !== "json" && fuente !== "fake" && !url) {
      ultimoError.value = "No hay ninguna URL de premios configurada.";
      if (manual) {
        toast.aviso("Falta la URL", "Configura la URL del JSON de premios primero.");
      }
      return false;
    }

    comprobando.value = true;
    ultimoError.value = null;
    yaInicializado.value = true;

    try {
      const rtveUrl = manual ? "/api/loteria-navidad.json?refresh=1" : "/api/loteria-navidad.json";
      const selaeUrl = manual ? "/api/loteria-selae.json?refresh=1" : "/api/loteria-selae.json";
      let ok = false;

      if (fuente === "json") {
        ok = cargarPremiosDesdeConfigJson();
        if (!ok) {
          throw new Error("No se encontró un fichero JSON de premios válido en src/config (VITE_LOTERIA_PREMIOS_JSON_FILE).");
        }
      } else if (fuente === "fake") {
        const fakeDesdeEnv = parsearPremiosFakeEnv(import.meta.env as Record<string, unknown>);
        ok = fakeDesdeEnv
          ? loteriaService.cargarPremiosDesdeObjeto(fakeDesdeEnv)
          : await loteriaService.cargarPremios("/api/loteria-fake.json");
      } else if (fuente === "rtve") {
        ok = Capacitor.isNativePlatform() ? await loteriaService.cargarDesdeRtveNativo() : await loteriaService.cargarPremios(rtveUrl);
      } else if (fuente === "selae") {
        ok = Capacitor.isNativePlatform() ? await loteriaService.cargarDesdeSelaeNativo() : await loteriaService.cargarPremios(selaeUrl);
      } else {
        ok = await loteriaService.cargarPremios(url ?? "");
        // Si falla la URL de Pablo Clemente, usar el endpoint propio basado en RTVE
        if (!ok) {
          ok = Capacitor.isNativePlatform() ? await loteriaService.cargarDesdeRtveNativo() : await loteriaService.cargarPremios(rtveUrl);
        }
      }

      if (!ok) {
        throw new Error(loteriaService.error.value || "No se pudo descargar el JSON de premios.");
      }

      estadoSorteo.value = loteriaService.datosPremios.value.status || null;
      ultimaComprobacion.value = new Date();
      guardarPremiosEnStorage(loteriaService.datosPremios.value, ultimaComprobacion.value);

      const { totalPremiados, totalPremioAcumulado } = recalcularPremiosDecimos();

      if (manual || totalPremiados > 0) {
        if (decimoStore.todosLosDecimos.length === 0) {
          toast.info("Premios actualizados", "Se han cargado los números premiados de la fuente.");
        } else if (totalPremiados > 0) {
          toast.exito(
            "¡Premios encontrados!",
            `${totalPremiados} décimo(s) premiado(s): ${formatearImporte(totalPremioAcumulado)} € en total.`,
          );
        } else {
          toast.info("Comprobación completada", "Ninguno de tus décimos tiene premio por ahora.");
        }
      }

      return true;
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : "Error desconocido al comprobar premios.";
      ultimoError.value = mensaje;
      if (manual) {
        toast.error("Error al comprobar premios", mensaje);
      }
      return false;
    } finally {
      comprobando.value = false;
    }
  };

  /**
   * Detiene el temporizador automático si está activo.
   */
  const detenerAutoComprobacion = (): void => {
    if (temporizador !== null) {
      clearInterval(temporizador);
      temporizador = null;
    }
  };

  /**
   * Configura la comprobación periódica cada N minutos (0 desactiva el intervalo).
   */
  const configurarAutoComprobacion = (minutos: number): void => {
    detenerAutoComprobacion();
    if (sorteoFinalizado.value) {
      return;
    }
    const minutosValidos = Math.max(0, Math.floor(minutos));
    if (decimoStore.configuracion.intervaloComprobacionMinutos !== minutosValidos) {
      decimoStore.actualizarConfiguracion({ intervaloComprobacionMinutos: minutosValidos });
    }

    if (minutosValidos > 0) {
      temporizador = setInterval(
        () => {
          void comprobarAhora(false);
        },
        minutosValidos * 60 * 1000,
      );
    }
  };

  /**
   * Exporta los premios actualmente cargados en memoria en formato JSON enriquecido (esquema v2).
   */
  const exportarPremiosJson = (): string => {
    const premiosEnriquecidos: Record<
      string,
      {
        importeBillete: number;
        importeDecimo: number;
        categoria: string;
        tipoPremio: TipoPremio | null;
        premioReferencia: PremioReferencia | null;
      }
    > = {};

    for (const item of premiosLista.value) {
      premiosEnriquecidos[item.numero] = {
        importeBillete: item.importeBillete,
        importeDecimo: item.importeDecimo,
        categoria: item.categoria,
        tipoPremio: item.tipoPremio,
        premioReferencia: item.premioReferencia,
      };
    }

    return JSON.stringify(
      {
        app: "MisLotos",
        tipo: "premios",
        version: 2,
        fechaExportacion: new Date().toISOString(),
        fuente: decimoStore.configuracion.fuentePremios ?? "pablo",
        estadoSorteo: estadoSorteo.value ?? loteriaService.datosPremios.value.status ?? "0",
        totalPremios: premiosLista.value.length,
        premios: premiosEnriquecidos,
      },
      null,
      2,
    );
  };

  /**
   * Importa premios desde un texto JSON (en formato exportado por MisLotos o diccionario PremioData plano),
   * combinándolos o reemplazando los actuales, y recalcula los décimos del usuario.
   */
  const importarPremiosJson = (
    contenido: string,
    modo: "combinar" | "reemplazar" = "combinar",
  ): { importados: number; omitidos: number; decimosPremiados: number } => {
    if (!importarPremiosHabilitado.value) {
      throw new Error("La importación de premios está deshabilitada por configuración.");
    }

    const parsed = JSON.parse(contenido) as unknown;
    const { nuevoStatus, entradasValidas, importados, omitidos } = normalizarObjetoPremios(parsed);

    if (importados === 0) {
      return { importados: 0, omitidos, decimosPremiados: 0 };
    }

    const baseDatos: PremioData =
      modo === "reemplazar"
        ? { status: nuevoStatus }
        : {
            ...loteriaService.datosPremios.value,
            status:
              loteriaService.datosPremios.value.status && loteriaService.datosPremios.value.status !== "0"
                ? loteriaService.datosPremios.value.status
                : nuevoStatus,
          };

    const datosFinales: PremioData = {
      ...baseDatos,
      ...entradasValidas,
    };

    loteriaService.cargarPremiosDesdeObjeto(datosFinales);
    estadoSorteo.value = datosFinales.status || null;
    ultimaComprobacion.value = new Date();
    ultimoError.value = null;
    yaInicializado.value = true;
    guardarPremiosEnStorage(datosFinales, ultimaComprobacion.value);

    const { totalPremiados } = recalcularPremiosDecimos();

    return {
      importados,
      omitidos,
      decimosPremiados: totalPremiados,
    };
  };

  /**
   * Restaura los premios guardados en localStorage si no hay ninguno cargado en memoria.
   */
  const restaurarPremiosLocales = (): boolean => {
    const guardado = leerPremiosDeStorage();
    if (!guardado || Object.keys(guardado.datos).length <= 1) {
      return false;
    }

    loteriaService.cargarPremiosDesdeObjeto(guardado.datos);
    estadoSorteo.value = guardado.datos.status || null;
    ultimaComprobacion.value = guardado.fecha;
    ultimoError.value = null;
    yaInicializado.value = true;
    recalcularPremiosDecimos();
    return true;
  };

  /**
   * Limpia la lista actual de premios cargados en memoria y su caché local.
   */
  const limpiarListaPremios = (): void => {
    loteriaService.limpiarPremios();
    limpiarPremiosDeStorage();
    ultimaComprobacion.value = null;
    ultimoError.value = null;
    estadoSorteo.value = null;
    yaInicializado.value = true;
  };

  const premiosLista = computed<PremioItem[]>(() => {
    const lista: PremioItem[] = [];
    for (const [clave, valor] of Object.entries(loteriaService.datosPremios.value)) {
      if (clave === "status" || !valor) continue;
      const numero = clave.replace(/\D/g, "").padStart(5, "0").slice(0, 5);
      if (numero.length !== 5) continue;

      const resultado = loteriaService.verificarPremio(numero);
      if (!resultado.esPremiado || !resultado.premio) continue;

      const limpio = resultado.premio.replace(/[^\d.,]/g, "").replace(",", ".");
      const importeBillete = Number.parseFloat(limpio);
      if (!Number.isFinite(importeBillete) || importeBillete <= 0) continue;

      lista.push({
        numero,
        importeBillete: redondearImporte(importeBillete),
        importeDecimo: redondearImporte(importeBillete / 10),
        categoria: resultado.categoria || "Premio",
        tipoPremio: resultado.tipoPremio,
        premioReferencia: resultado.premioReferencia,
      });
    }
    return lista;
  });

  /**
   * Comprueba un número concreto frente a los datos cargados (incluyendo
   * aproximaciones, terminaciones, centenas, pedreas y reintegro).
   */
  const verificarNumero = (numero: string, apuesta = 20) => {
    // Acceder a datosPremios.value para mantener la reactividad en computed
    const datos = loteriaService.datosPremios.value;
    if (!datos || Object.keys(datos).length === 0) {
      return { encontrado: false as const, numero };
    }

    const resultado = loteriaService.verificarPremio(numero);
    if (!resultado.esPremiado || !resultado.premio) {
      return { encontrado: false as const, numero };
    }

    const limpio = resultado.premio.replace(/[^\d.,]/g, "").replace(",", ".");
    const importeBillete = Number.parseFloat(limpio);
    if (!Number.isFinite(importeBillete) || importeBillete <= 0) {
      return { encontrado: false as const, numero };
    }

    return {
      encontrado: true as const,
      numero,
      categoria: resultado.categoria || "Premio",
      importeBillete: redondearImporte(importeBillete),
      premioCalculado: calcularPremioProporcional(resultado.premio, apuesta),
      tipoPremio: resultado.tipoPremio,
      premioReferencia: resultado.premioReferencia,
    };
  };

  return {
    comprobando: computed(() => comprobando.value),
    ultimaComprobacion: computed(() => ultimaComprobacion.value),
    ultimoError: computed(() => ultimoError.value),
    estadoSorteo: computed(() => estadoSorteo.value),
    yaInicializado: computed(() => yaInicializado.value),
    sorteoFinalizado,
    importarPremiosHabilitado,
    premiosLista,
    comprobarAhora,
    cargarPremiosDesdeConfigJson,
    restaurarPremiosLocales,
    exportarPremiosJson,
    importarPremiosJson,
    limpiarListaPremios,
    configurarAutoComprobacion,
    detenerAutoComprobacion,
    verificarNumero,
  };
}
