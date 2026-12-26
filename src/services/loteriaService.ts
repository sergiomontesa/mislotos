/**
 * Servicio para consultar y comparar números premiados de la Lotería de Navidad
 * Basado en la estructura de datos del blog de Pablo Clemente Pérez
 * y adaptado para funcionar con la aplicación MisLotos
 * Soporta: premios principales, aproximaciones, terminaciones (2 cifras), centenas, pedrea y reintegro
 */

import { ref, computed } from "vue";
import { CapacitorHttp } from "@capacitor/core";
import type { Decimo, TipoPremio, PremioReferencia } from "@/types/decimo";
import premiosNavidadConfig from "@/config/premiosNavidad.json";
import { parsearHtmlRtve, parsearHtmlSelae, RTVE_LOTERIA_URLS, SELAE_PROVISIONAL_URL } from "@/utils/loteriaParsers";

/**
 * Interfaz para los datos de premios obtenidos
 * Formato: { status: "4", "12345": "4000000|El Gordo", "12345a": "20000|Aproximación al Gordo", ... }
 * Sufijos Pablo Clemente: a=aproximación, c=centena, t=terminación, r=reintegro
 */
export interface PremioData {
  status: string;
  [numero: string]: string; // Número -> "cantidad|categoría" o solo "cantidad"
}

/**
 * Resultado extendido de verificación de premio
 */
export interface ResultadoVerificacionPremio {
  esPremiado: boolean;
  premio: string | null; // Importe por serie (ej. "20000")
  categoria: string | null; // Nombre legible (ej. "Aproximación al Gordo")
  cantidad: string | null; // Alias de premio
  tipoPremio: TipoPremio | null; // principal, aproximacion, terminacion, centena, pedrea, reintegro
  premioReferencia: PremioReferencia | null; // A qué premio principal está asociado
}

/**
 * Mapeo de sufijos del JSON de Pablo Clemente a tipos de premio
 */
const SUFIJO_A_TIPO: Record<string, { tipo: TipoPremio; referencia: PremioReferencia }> = {
  a: { tipo: "aproximacion", referencia: "1er_premio" }, // Se ajustará según el número base
  c: { tipo: "centena", referencia: "1er_premio" },
  t: { tipo: "terminacion", referencia: "1er_premio" },
  r: { tipo: "reintegro", referencia: "1er_premio" },
};

/**
 * Servicio para consultar premios de la lotería
 */
export const useLoteriaService = () => {
  // Estado
  const datosPremios = ref<PremioData>({
    status: "0",
  });
  const cargaExitosa = ref(false);
  const error = ref<string | null>(null);
  const ultimasActualizacion = ref<Date>(new Date());

  // Cache de números principales para determinar referencias
  let numerosPrincipales: Map<string, string> = new Map(); // numero -> categoria principal

  /**
   * Cargar datos de premios directamente desde un objeto en memoria (ej. fuente fake desde .env)
   */
  const cargarPremiosDesdeObjeto = (data: PremioData): boolean => {
    error.value = null;
    datosPremios.value = data;
    cargaExitosa.value = true;
    ultimasActualizacion.value = new Date();
    construirCachePrincipales();
    return true;
  };

  /**
   * Construir cache de números principales (1º, 2º, 3º, 4º, 5º) para resolver referencias
   * Identifica los premios principales ya sea por categoría explícita (formato "cantidad|categoría")
   * o por importe coincidente con la configuración oficial (premiosNavidad.json)
   */
  function construirCachePrincipales(): void {
    numerosPrincipales.clear();

    // Mapa de importes por serie -> categoría para identificación automática
    const importeACategoria: Record<number, string> = {};
    for (const p of premiosNavidadConfig) {
      if (p.tipo === "principal" && p.premioSerie > 0) {
        importeACategoria[p.premioSerie] = p.categoria;
      }
    }

    for (const [clave, valor] of Object.entries(datosPremios.value)) {
      if (clave === "status" || !valor) continue;
      // Solo claves base (5 dígitos sin sufijo)
      if (/^\d{5}$/.test(clave)) {
        let categoria = "";
        const partes = valor.includes("|") ? valor.split("|") : [valor, ""];
        const cantidadStr = partes[0];
        categoria = partes[1]?.trim() || "";

        // Si no hay categoría explícita, intentar inferirla por el importe
        if (!categoria) {
          const importe = Math.round(parseFloat(cantidadStr.replace(/[^\d.,]/g, "").replace(",", ".")) || 0);
          if (importeACategoria[importe]) {
            categoria = importeACategoria[importe];
          }
        }

        if (categoria) {
          numerosPrincipales.set(clave, categoria);
        }
      }
    }
  }

  /**
   * Determinar la referencia del premio principal basándose en el número base
   */
  function determinarReferencia(numeroBase: string, _sufijo: string): PremioReferencia | null {
    const categoriaPrincipal = numerosPrincipales.get(numeroBase);
    if (!categoriaPrincipal) return null;

    if (categoriaPrincipal.includes("1.er") || categoriaPrincipal.includes("Gordo")) return "1er_premio";
    if (categoriaPrincipal.includes("2.º")) return "2do_premio";
    if (categoriaPrincipal.includes("3.er")) return "3er_premio";
    if (categoriaPrincipal.includes("4.º")) {
      // Para 4º premio hay dos, distinguir por orden
      const existentes = Array.from(numerosPrincipales.entries()).filter(([_, cat]) => cat.includes("4.º"));
      const idx = existentes.findIndex(([num]) => num === numeroBase);
      return idx === 0 ? "4to_premio_1" : "4to_premio_2";
    }
    return null;
  }

  /**
   * Cargar datos de premios desde la URL configurada
   * En producción apuntaría a la API alojada
   */
  const cargarPremios = async (url: string): Promise<boolean> => {
    try {
      error.value = null;

      const response = await fetch(url, {
        method: "GET",
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error(`Error HTTP: ${response.status}`);
      }

      const data = await response.json();
      datosPremios.value = data;
      cargaExitosa.value = true;
      ultimasActualizacion.value = new Date();
      construirCachePrincipales();

      console.log("📊 Datos de premios actualizados:", Object.keys(datosPremios.value).length - 1, "números");
      return true;
    } catch (err) {
      console.error("❌ Error al cargar premios de lotería:", err);
      error.value = err instanceof Error ? err.message : "Error desconocido";
      cargaExitosa.value = false;
      return false;
    }
  };

  /**
   * Descarga y parsea directamente las 20 páginas de RTVE desde Android nativo (sin CORS)
   * Nota: RTVE solo publica la tabla principal, no aproximaciones/terminaciones/centenas
   */
  const cargarDesdeRtveNativo = async (): Promise<boolean> => {
    try {
      error.value = null;
      const diccionario: PremioData = { status: "4" };
      const resultados = await Promise.allSettled(
        RTVE_LOTERIA_URLS.map(async (url) => {
          const resp = await CapacitorHttp.get({
            url,
            headers: { "User-Agent": "MisLotos/1.0", Accept: "text/html,application/xhtml+xml" },
          });
          if (resp.status < 200 || resp.status >= 300 || typeof resp.data !== "string") {
            throw new Error(`HTTP ${resp.status} en ${url}`);
          }
          return resp.data;
        }),
      );

      let paginasOk = 0;
      for (const res of resultados) {
        if (res.status === "fulfilled") {
          parsearHtmlRtve(res.value, diccionario);
          paginasOk += 1;
        }
      }

      if (paginasOk === 0) {
        throw new Error("No se pudo obtener ninguna página de premios desde RTVE.");
      }

      datosPremios.value = diccionario;
      cargaExitosa.value = true;
      ultimasActualizacion.value = new Date();
      construirCachePrincipales();
      return true;
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Error al consultar RTVE";
      cargaExitosa.value = false;
      return false;
    }
  };

  /**
   * Descarga y parsea directamente la tabla provisional de SELAE desde Android nativo (sin CORS)
   * SELAE SÍ incluye aproximaciones (a), centenas (c) y terminaciones (t) en la tabla
   */
  const cargarDesdeSelaeNativo = async (): Promise<boolean> => {
    try {
      error.value = null;
      const resp = await CapacitorHttp.get({
        url: SELAE_PROVISIONAL_URL,
        headers: { "User-Agent": "Mozilla/5.0 (compatible; MisLotos/1.0)", Accept: "text/html,application/xhtml+xml" },
      });
      if (resp.status < 200 || resp.status >= 300 || typeof resp.data !== "string") {
        throw new Error(`HTTP ${resp.status} al consultar SELAE`);
      }

      datosPremios.value = parsearHtmlSelae(resp.data);
      cargaExitosa.value = true;
      ultimasActualizacion.value = new Date();
      construirCachePrincipales();
      return true;
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Error al consultar SELAE";
      cargaExitosa.value = false;
      return false;
    }
  };

  /**
   * Verificar si un número de décimo es premiado
   * Retorna información extendida incluyendo tipo de premio y referencia
   * IMPORTANTE: Para el Gordo, terminación (2 cifras) + reintegro (1 cifra) SE SUMAN = 1200/serie (120€/décimo)
   */
  const verificarPremio = (numeroDecimo: string): ResultadoVerificacionPremio => {
    // Normalizar el número (quitar guiones, espacios, asegurar 5 dígitos)
    const numeroLimpio = numeroDecimo
      .replace(/\D/g, "") // Quitar todo lo que no sea dígito
      .padStart(5, "0") // Asegurar 5 dígitos
      .substring(0, 5); // Tomar solo los primeros 5 dígitos

    if (numeroLimpio.length !== 5) {
      return {
        esPremiado: false,
        premio: null,
        categoria: null,
        cantidad: null,
        tipoPremio: null,
        premioReferencia: null,
      };
    }

    // Obtener el número del Gordo (1er premio) para cálculos de terminación+reintegro
    const gordoEntry = Array.from(numerosPrincipales.entries()).find(([_, cat]) => cat.includes("1.er") || cat.includes("Gordo"));
    const gordoNumero = gordoEntry?.[0] || null;
    const gordoTerminacion2 = gordoNumero?.slice(-2) || null; // 2 últimas cifras
    const gordoTerminacion1 = gordoNumero?.slice(-1) || null; // última cifra

    // 1. Buscar coincidencia exacta en los datos cargados
    let premioInfo = datosPremios.value[numeroLimpio];
    let tipoPremio: TipoPremio | null = "principal";
    let premioReferencia: PremioReferencia | null = null;
    let importe = 0;
    let esTerminacionGordo = false; // Flag para detectar terminación del Gordo (suma reintegro)

    // Si hay coincidencia exacta, intentar inferir el tipo de premio por el importe
    if (premioInfo && premioInfo !== "") {
      const [cantidadStr, categoriaStr = ""] = premioInfo.includes("|") ? premioInfo.split("|") : [premioInfo, ""];
      const categoriaLower = categoriaStr.trim().toLowerCase();
      importe = Math.round(parseFloat(cantidadStr.replace(/[^\d.,]/g, "").replace(",", ".")) || 0);

      if (categoriaLower.includes("pedrea")) {
        tipoPremio = "pedrea";
        premioReferencia = null;
      } else if (importe === 1000) {
        const terminacion = numeroLimpio.slice(-2);
        const centena = numeroLimpio.slice(0, 3);
        let clasificado = false;

        for (const [numPrincipal, cat] of numerosPrincipales.entries()) {
          if (
            (cat.includes("1.er") || cat.includes("Gordo") || cat.includes("2.º") || cat.includes("3.er")) &&
            numPrincipal.slice(-2) === terminacion
          ) {
            tipoPremio = "terminacion";
            premioReferencia = determinarReferencia(numPrincipal, "t");
            if (cat.includes("1.er") || cat.includes("Gordo")) {
              esTerminacionGordo = true;
            }
            clasificado = true;
            break;
          }
        }

        if (!clasificado) {
          for (const [numPrincipal, cat] of numerosPrincipales.entries()) {
            if (
              (cat.includes("1.er") || cat.includes("Gordo") || cat.includes("2.º") || cat.includes("3.er") || cat.includes("4.º")) &&
              numPrincipal.slice(0, 3) === centena &&
              numPrincipal !== numeroLimpio
            ) {
              tipoPremio = "centena";
              premioReferencia = determinarReferencia(numPrincipal, "c");
              clasificado = true;
              break;
            }
          }
        }

        if (!clasificado) {
          tipoPremio = "pedrea";
          premioReferencia = null;
        }
      } else {
        // Mapear importe único por serie a tipo de premio y referencia
        const configPremio = premiosNavidadConfig.find((p) => p.premioSerie === importe);
        if (configPremio) {
          tipoPremio = configPremio.tipo as TipoPremio;
          premioReferencia = configPremio.premioReferencia as PremioReferencia | null;
        } else if (importe === 20000) {
          tipoPremio = "aproximacion";
          premioReferencia = "1er_premio";
        } else if (importe === 12500) {
          tipoPremio = "aproximacion";
          premioReferencia = "2do_premio";
        } else if (importe === 9600) {
          tipoPremio = "aproximacion";
          premioReferencia = "3er_premio";
        } else if (importe === 200) {
          tipoPremio = "reintegro";
          premioReferencia = "1er_premio";
        }
      }
    }

    // 2. Si no hay coincidencia exacta, calcular localmente usando números principales
    if (!premioInfo || premioInfo === "") {
      // Prioridad 1: Premio principal (match exacto ya se hizo arriba, esto es para datos sin categoría)
      // Prioridad 2: Aproximación (anterior/posterior a 1º, 2º, 3º)
      for (const [numPrincipal, cat] of numerosPrincipales.entries()) {
        if (cat.includes("1.er") || cat.includes("Gordo") || cat.includes("2.º") || cat.includes("3.er")) {
          const numPrincipalInt = parseInt(numPrincipal, 10);
          const aproxAnterior = String(numPrincipalInt - 1).padStart(5, "0");
          const aproxPosterior = String(numPrincipalInt + 1).padStart(5, "0");
          if (numeroLimpio === aproxAnterior || numeroLimpio === aproxPosterior) {
            let importeCalc = "20000";
            if (cat.includes("2.º")) importeCalc = "12500";
            else if (cat.includes("3.er")) importeCalc = "9600";
            premioInfo = `${importeCalc}|Aproximación`;
            tipoPremio = "aproximacion";
            premioReferencia = determinarReferencia(numPrincipal, "a");
            break;
          }
        }
      }
    }

    // Prioridad 3: Terminación (2 últimas cifras) de 1º, 2º, 3º premio
    if (!premioInfo || premioInfo === "") {
      const terminacion = numeroLimpio.slice(-2);
      for (const [numPrincipal, cat] of numerosPrincipales.entries()) {
        if (cat.includes("1.er") || cat.includes("Gordo") || cat.includes("2.º") || cat.includes("3.er")) {
          if (numPrincipal.slice(-2) === terminacion) {
            const esGordo = cat.includes("1.er") || cat.includes("Gordo");
            premioInfo = esGordo ? "1200|Terminación + Reintegro" : "1000|Terminación";
            tipoPremio = "terminacion";
            premioReferencia = determinarReferencia(numPrincipal, "t");
            if (esGordo) esTerminacionGordo = true;
            break;
          }
        }
      }
    }

    // Prioridad 4: Centena (3 primeras cifras) de 1º, 2º, 3º, 4º premios
    if (!premioInfo || premioInfo === "") {
      const centena = numeroLimpio.slice(0, 3);
      for (const [numPrincipal, cat] of numerosPrincipales.entries()) {
        if (cat.includes("1.er") || cat.includes("Gordo") || cat.includes("2.º") || cat.includes("3.er") || cat.includes("4.º")) {
          if (numPrincipal.slice(0, 3) === centena && numPrincipal !== numeroLimpio) {
            const aprox1 = String(Number(numPrincipal) - 1).padStart(5, "0");
            const aprox2 = String(Number(numPrincipal) + 1).padStart(5, "0");
            if (numeroLimpio !== aprox1 && numeroLimpio !== aprox2) {
              premioInfo = "1000|Centena";
              tipoPremio = "centena";
              premioReferencia = determinarReferencia(numPrincipal, "c");
              break;
            }
          }
        }
      }
    }

    // Prioridad 5: Reintegro (última cifra del 1º premio) - SOLO si no es terminación del Gordo (ya incluido)
    if (!premioInfo || premioInfo === "") {
      if (gordoTerminacion1 && numeroLimpio.slice(-1) === gordoTerminacion1) {
        // Verificar que NO sea terminación del Gordo (que ya incluye reintegro)
        const esTerminacionGordoLocal = gordoTerminacion2 && numeroLimpio.slice(-2) === gordoTerminacion2;
        if (!esTerminacionGordoLocal) {
          premioInfo = "200|Reintegro";
          tipoPremio = "reintegro";
          premioReferencia = "1er_premio";
        }
      }
    }

    // 3. Buscar en datos con sufijos (formato Pablo Clemente JSON)
    if (!premioInfo || premioInfo === "") {
      for (const sufijo of ["a", "c", "t", "r"]) {
        const claveConSufijo = `${numeroLimpio}${sufijo}`;
        const info = datosPremios.value[claveConSufijo];
        if (info && info !== "") {
          premioInfo = info;
          const mapping = SUFIJO_A_TIPO[sufijo];
          if (mapping) {
            tipoPremio = mapping.tipo;
            premioReferencia = determinarReferenciaDesdeSufijo(numeroLimpio, sufijo);
            // Para terminación con sufijo 't', verificar si es del Gordo
            if (sufijo === "t" && premioReferencia === "1er_premio") {
              esTerminacionGordo = true;
              // Ajustar premioInfo para incluir reintegro si no lo trae
              if (!premioInfo.includes("Reintegro") && !premioInfo.includes("1200")) {
                const [cant] = premioInfo.split("|");
                const num = parseFloat(cant.replace(/[^\d.,]/g, "").replace(",", ".")) || 0;
                if (num === 1000) premioInfo = "1200|Terminación + Reintegro";
              }
            }
          }
          break;
        }
      }
    }

    // 4. Fallback: buscar en datosPremios directamente
    if (!premioInfo || premioInfo === "") {
      premioInfo = datosPremios.value[numeroLimpio];
    }

    if (!premioInfo || premioInfo === "") {
      return {
        esPremiado: false,
        premio: null,
        categoria: null,
        cantidad: null,
        tipoPremio: null,
        premioReferencia: null,
      };
    }

    // Parsear la información (formato: "cantidad|categoría" o solo "cantidad")
    const [cantidad, categoria] = premioInfo.includes("|") ? premioInfo.split("|") : [premioInfo, ""];
    let importeNumerico = parseFloat((cantidad ?? "").replace(/[^\d.,]/g, "").replace(",", ".")) || 0;

    if (importeNumerico <= 0) {
      return {
        esPremiado: false,
        premio: null,
        categoria: null,
        cantidad: null,
        tipoPremio: null,
        premioReferencia: null,
      };
    }

    // Si es terminación del Gordo y el importe es 1000, corregir a 1200 (suma reintegro)
    if (esTerminacionGordo && importeNumerico === 1000) {
      importeNumerico = 1200;
    }

    // Determinar categoría si no está explícita
    let categoriaDefinida = categoria ? categoria.trim() : null;
    if (!categoriaDefinida) {
      if (tipoPremio === "pedrea") {
        categoriaDefinida = "Pedrea";
      } else if (tipoPremio === "terminacion") {
        categoriaDefinida = esTerminacionGordo ? "Terminación del Gordo + Reintegro" : "Terminación";
      } else if (tipoPremio === "centena") {
        categoriaDefinida = "Centena";
      } else {
        categoriaDefinida = obtenerCategoriaPorPremio(String(importeNumerico), numeroLimpio);
      }
    }

    return {
      esPremiado: true,
      premio: String(importeNumerico) || null,
      categoria: categoriaDefinida || null,
      cantidad: String(importeNumerico) || null,
      tipoPremio,
      premioReferencia,
    };
  };

  /**
   * Determinar referencia para claves con sufijo (formato Pablo Clemente)
   * Ej: clave "72479a" -> número base "72479" es aproximación al principal "72480"
   */
  function determinarReferenciaDesdeSufijo(numeroConSufijo: string, sufijo: string): PremioReferencia | null {
    // Para claves con sufijo en el JSON de Pablo, el número YA ES el premiado (aprox, centena, etc.)
    // Necesitamos encontrar a qué principal pertenece buscando en numerosPrincipales
    // Heurística: buscar principal más cercano numéricamente
    let mejorMatch: PremioReferencia | null = null;
    let menorDistancia = Infinity;

    for (const [numPrincipal, cat] of numerosPrincipales.entries()) {
      const principalInt = parseInt(numPrincipal, 10);
      const actualInt = parseInt(numeroConSufijo, 10);
      const distancia = Math.abs(principalInt - actualInt);

      // Para aproximaciones, distancia debe ser 1
      if (sufijo === "a" && distancia === 1) {
        return determinarReferencia(numPrincipal, sufijo);
      }
      // Para centenas, misma centena (3 primeras cifras)
      if (sufijo === "c" && numPrincipal.slice(0, 3) === numeroConSufijo.slice(0, 3)) {
        return determinarReferencia(numPrincipal, sufijo);
      }
      // Para terminaciones, misma terminación (2 últimas cifras)
      if (sufijo === "t" && numPrincipal.slice(-2) === numeroConSufijo.slice(-2)) {
        return determinarReferencia(numPrincipal, sufijo);
      }
      // Para reintegro, misma última cifra del Gordo
      if (sufijo === "r" && cat.includes("1.er")) {
        return "1er_premio";
      }

      if (distancia < menorDistancia) {
        menorDistancia = distancia;
        mejorMatch = determinarReferencia(numPrincipal, sufijo);
      }
    }
    return mejorMatch;
  }

  /**
   * Obtener categoría basándose en la configuración oficial de premios (src/config/premiosNavidad.json)
   */
  const obtenerCategoriaPorPremio = (cantidad: string | null, _numero: string): string | null => {
    if (!cantidad) return null;

    const numCant = Math.round(parseFloat(cantidad.replace(/[^\d.,]/g, "").replace(",", ".")) || 0);
    if (numCant <= 0) return null;

    // Para 1000 € sin clasificación previa, devolver Pedrea en lugar de coincidir con la primera terminación
    if (numCant === 1000) return "Pedrea";

    // Buscar coincidencia exacta en config
    const coincidenciaExacta = premiosNavidadConfig.find((p) => p.premioSerie === numCant);
    if (coincidenciaExacta) {
      return coincidenciaExacta.categoria;
    }

    // Rangos conocidos
    if (numCant === 20000) return "Aproximación al Gordo";
    if (numCant === 12500) return "Aproximación al 2.º premio";
    if (numCant === 9600) return "Aproximación al 3.er premio";
    if (numCant === 200) return "Reintegro";
    if (numCant > 1000 && numCant < 60000) return "Premio acumulado / Aproximación";

    return "Premio";
  };

  /**
   * Limpia los datos de premios cargados en memoria
   */
  const limpiarPremios = (): void => {
    datosPremios.value = { status: "0" };
    cargaExitosa.value = false;
    error.value = null;
    numerosPrincipales.clear();
  };

  /**
   * Verificar múltiples décimos a la vez
   */
  const verificarMultiplesPremios = (
    decimos: Decimo[],
  ): Array<{
    decimo: Decimo;
    esPremiado: boolean;
    premio: string | null;
    categoria: string | null;
    tipoPremio: TipoPremio | null;
    premioReferencia: PremioReferencia | null;
  }> => {
    return decimos.map((decimo) => {
      const resultado = verificarPremio(decimo.numero);
      return {
        decimo,
        esPremiado: resultado.esPremiado,
        premio: resultado.premio,
        categoria: resultado.categoria,
        tipoPremio: resultado.tipoPremio,
        premioReferencia: resultado.premioReferencia,
      };
    });
  };

  /**
   * Obtener resumen estadístico de los décimos vs premios
   */
  const obtenerEstadisticas = (
    decimos: Decimo[],
  ): {
    totalDecimos: number;
    decimosPremiados: number;
    totalPremio: number;
    porcentajeGanador: number;
    detalles: Array<{
      decimo: string;
      esPremiado: boolean;
      cantidad: string | null;
      tipoPremio: TipoPremio | null;
    }>;
  } => {
    const resultados = verificarMultiplesPremios(decimos);

    const totalDecimos = decimos.length;
    const decimosPremiados = resultados.filter((r) => r.esPremiado).length;
    const totalPremio = resultados
      .filter((r) => r.esPremiado && r.premio)
      .reduce((sum, r) => {
        const num = parseFloat(r.premio!.replace(/[^\d]/g, "")) || 0;
        return sum + num;
      }, 0);

    return {
      totalDecimos,
      decimosPremiados,
      totalPremio,
      porcentajeGanador: totalDecimos > 0 ? (decimosPremiados / totalDecimos) * 100 : 0,
      detalles: resultados.map((r) => ({
        decimo: r.decimo.numero,
        esPremiado: r.esPremiado,
        cantidad: r.premio,
        tipoPremio: r.tipoPremio,
      })),
    };
  };

  return {
    // State
    datosPremios,
    cargaExitosa,
    error,
    ultimasActualizacion,

    // Getters
    esCargado: computed(() => cargaExitosa.value && Object.keys(datosPremios.value).length > 1),

    // Actions
    cargarPremios,
    cargarPremiosDesdeObjeto,
    cargarDesdeRtveNativo,
    cargarDesdeSelaeNativo,
    limpiarPremios,
    verificarPremio,
    verificarMultiplesPremios,
    obtenerEstadisticas,
    obtenerCategoriaPorPremio,
  };
};
