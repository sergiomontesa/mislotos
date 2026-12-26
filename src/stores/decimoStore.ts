/**
 * Pinia store para la gestión de décimos de Lotería de Navidad
 * Almacenamiento persistente local con Capacitor Storage
 */

import { defineStore } from "pinia";
import type { Decimo, FiltrosDecimo, ResumenGastos, ConfiguracionApp, EstadisticasApp, FuentePremios } from "@/types/decimo";
import { ref, computed } from "vue";
import { generarId } from "@/utils/id";
import { redondearImporte } from "@/utils/moneda";

/**
 * Keys para el almacenamiento local
 */
const STORAGE_KEYS = {
  DECIMOS: "decimos:lista",
  GASTOS: "decimos:resumen",
  CONFIGURACION: "decimos:config",
  ESTADISTICAS: "decimos:estadisticas",
} as const;

/**
 * Obtener valor de almacenamiento con manejo de errores
 */
function getStored<T>(key: string): T | null {
  try {
    const valor = localStorage.getItem(key);
    return valor ? JSON.parse(valor) : null;
  } catch (error) {
    console.warn(`No se pudo obtener ${key}:`, error);
    return null;
  }
}

/**
 * Guardar valor en almacenamiento
 */
function setStored<T>(key: string, valor: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(valor));
  } catch (error) {
    console.error(`No se pudo guardar ${key}:`, error);
  }
}

const FUENTES_PREMIOS_VALIDAS: ReadonlySet<FuentePremios> = new Set(["pablo", "rtve", "selae", "fake", "json"]);
const FILTROS_PREMIOS_VALIDOS: ReadonlySet<string> = new Set(["todos", "sin_pedrea", "principal", "pedrea"]);

/**
 * Obtiene la fuente de premios configurada en la variable de entorno.
 * Devuelve "pablo" por defecto si no está definida o no es válida.
 */
function obtenerFuentePremiosDesdeEnv(): FuentePremios {
  const raw = import.meta.env.VITE_LOTERIA_FUENTE_PREMIOS;
  if (typeof raw !== "string") {
    return "pablo";
  }
  const normalizada = raw.trim().toLowerCase() as FuentePremios;
  return FUENTES_PREMIOS_VALIDAS.has(normalizada) ? normalizada : "pablo";
}

/**
 * Store principal para gestionar los décimos
 */
export const useDecimoStore = defineStore("decimos", () => {
  // Estado reactivo
  const decimos = ref<Decimo[]>([]);
  const configuracion = ref<ConfiguracionApp>({
    moneda: "EUR",
    temaOscuro: true,
    notificacionesActivadas: true,
    sonidoScanner: true,
    backupAutomatico: false,
    urlPremios: "https://api-loteria.pabloclementeperez.com/output/LoteriaNavidad.json",
    fuentePremios: obtenerFuentePremiosDesdeEnv(),
    intervaloComprobacionMinutos: 0,
    ordenCriterio: "reciente",
    ordenAscendente: false,
    premiosOrdenCriterio: "importe",
    premiosOrdenAscendente: false,
    premiosTamanyoPagina: 50,
    premiosOcultarPedrea: false,
    premiosFiltro: "todos",
  });
  const estadisticas = ref<EstadisticasApp>({
    totalDecimosLeidos: 0,
    totalGanados: 0,
    totalPerdidos: 0,
    promedioApuesta: 0,
    mejorMes: "",
    peorMes: "",
  });

  // Computed properties
  /** Obtener todos los décimos */
  const todosLosDecimos = computed(() => decimos.value);

  /** Filtrar décimos según criterios */
  const decimosFiltrados = computed(() => {
    const { ganador, searchQuery } = filtros.value;
    return decimos.value.filter((decimo) => {
      const coincideGanador = ganador === undefined || decimo.ganador === ganador;
      const coincideBusqueda =
        !searchQuery ||
        decimo.numero.toLowerCase().includes(searchQuery.toLowerCase()) ||
        decimo.descripcion.toLowerCase().includes(searchQuery.toLowerCase());
      return coincideGanador && coincideBusqueda;
    });
  });

  /** Obtener resumen de gastos */
  const resumenGastos = computed(() => {
    const totalInvertido = redondearImporte(
      decimos.value.reduce((sum, d) => {
        if (d.regalado) return sum;
        return sum + d.apuesta + (d.recargo ?? 0);
      }, 0),
    );
    const totalGanado = redondearImporte(
      decimos.value.filter((d) => d.ganador).reduce((sum, d) => sum + (d.premio !== undefined ? d.premio : d.apuesta * 2), 0),
    ); // Usa el premio real comprobado si existe; el recargo no suma al premio
    const balance = redondearImporte(totalGanado - totalInvertido);
    const cantidadDecimos = decimos.value.length;
    const porcentajeGanados = cantidadDecimos > 0 ? (decimos.value.filter((d) => d.ganador).length / cantidadDecimos) * 100 : 0;
    const porcentajePerdidos = cantidadDecimos > 0 ? 100 - porcentajeGanados : 0;

    return {
      totalInvertido,
      totalGanado,
      balance,
      cantidadDecimos,
      porcentajeGanados: Math.round(porcentajeGanados * 100) / 100,
      porcentajePerdidos: Math.round(porcentajePerdidos * 100) / 100,
    } as ResumenGastos;
  });

  /** Obtener filtros reactivos */
  const filtros = ref<FiltrosDecimo>({});

  const obtenerFiltros = computed(() => filtros.value);
  const actualizarFiltros = (nuevosFiltros: Partial<FiltrosDecimo>) => {
    filtros.value = { ...filtros.value, ...nuevosFiltros };
  };

  /** Añadir un nuevo décimo */
  const anyadirDecimo = (nuevoDecimo: Omit<Decimo, "id" | "createdAt" | "updatedAt">): string => {
    const id = generarId();
    const regalado = Boolean(nuevoDecimo.regalado);
    const recargo = regalado ? 0 : redondearImporte(Math.max(0, nuevoDecimo.recargo ?? 0));
    const decimo: Decimo = {
      id,
      codigoBarras: nuevoDecimo.codigoBarras || "",
      numero: nuevoDecimo.numero,
      apuesta: nuevoDecimo.apuesta,
      recargo,
      regalado,
      descripcion: nuevoDecimo.descripcion,
      fechaCompra: nuevoDecimo.fechaCompra || new Date(),
      ganador: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    decimos.value.unshift(decimo);
    guardarDecimosLocal();
    actualizarEstadisticas();
    return id;
  };

  /** Actualizar un décimo existente */
  const actualizarDecimo = (id: string, actualizaciones: Partial<Decimo>): boolean => {
    const indice = decimos.value.findIndex((d) => d.id === id);
    if (indice === -1) return false;

    decimos.value[indice] = {
      ...decimos.value[indice],
      ...actualizaciones,
      updatedAt: new Date(),
    };

    guardarDecimosLocal();
    actualizarEstadisticas();
    return true;
  };

  /** Eliminar un décimo */
  const eliminarDecimo = (id: string): boolean => {
    const indice = decimos.value.findIndex((d) => d.id === id);
    if (indice === -1) return false;

    decimos.value.splice(indice, 1);
    guardarDecimosLocal();
    actualizarEstadisticas();
    return true;
  };

  /** Limpiar todos los décimos */
  const limpiarTodos = (): void => {
    decimos.value = [];
    setStored(STORAGE_KEYS.DECIMOS, []);
    setStored(STORAGE_KEYS.GASTOS, {
      totalInvertido: 0,
      totalGanado: 0,
      balance: 0,
      cantidadDecimos: 0,
      porcentajeGanados: 0,
      porcentajePerdidos: 0,
    });
    actualizarEstadisticas();
  };

  /** Guardar décimos en localStorage */
  const guardarDecimosLocal = (): void => {
    setStored(STORAGE_KEYS.DECIMOS, decimos.value);
    setStored(STORAGE_KEYS.GASTOS, resumenGastos.value);
  };

  /** Cargar décimos desde localStorage */
  const cargarDecimosLocal = (): void => {
    const almacenados = getStored<Decimo[]>(STORAGE_KEYS.DECIMOS);
    if (almacenados) {
      decimos.value = almacenados;
      actualizarEstadisticas();
    }
  };

  /** Actualizar estadísticas */
  const actualizarEstadisticas = (): void => {
    const total = decimos.value.length;
    const ganados = decimos.value.filter((d) => d.ganador).length;

    estadisticas.value = {
      totalDecimosLeidos: total,
      totalGanados: ganados,
      totalPerdidos: total - ganados,
      promedioApuesta: total > 0 ? decimos.value.reduce((sum, d) => sum + d.apuesta, 0) / total : 0,
      mejorMes: "", // Se podría calcular basado en fechas
      peorMes: "", // Se podría calcular basado en fechas
    };
  };

  /** Obtener configuración */
  const obtenerConfiguracion = computed(() => configuracion.value);

  /** Actualizar configuración */
  const actualizarConfiguracion = (nuevaConfig: Partial<ConfiguracionApp>): void => {
    configuracion.value = { ...configuracion.value, ...nuevaConfig };
    setStored(STORAGE_KEYS.CONFIGURACION, configuracion.value);
  };

  /** Verificar si hay algún décimo ganador */
  const hayGanadores = computed(() => decimos.value.some((d) => d.ganador));

  /** Obtener décimos ganadores */
  const decimosGanadores = computed(() => decimos.value.filter((d) => d.ganador));

  /** Obtener décimos perdidos */
  const decimosPerdidos = computed(() => decimos.value.filter((d) => !d.ganador));

  /** Total apostado (importe jugado sin recargos) */
  const totalApostado = computed(() => decimos.value.reduce((sum, d) => sum + d.apuesta, 0));

  /** Exportar los décimos actuales en formato JSON legible */
  const exportarDecimosJson = (): string => {
    return JSON.stringify(
      {
        app: "MisLotos",
        version: 1,
        fechaExportacion: new Date().toISOString(),
        decimos: decimos.value,
      },
      null,
      2,
    );
  };

  /** Importar décimos desde un texto JSON (combinando o reemplazando los existentes) */
  const importarDecimosJson = (
    contenido: string,
    modo: "combinar" | "reemplazar" = "combinar",
  ): { importados: number; omitidos: number } => {
    const parsed = JSON.parse(contenido) as unknown;
    const listaCruda = Array.isArray(parsed)
      ? parsed
      : typeof parsed === "object" && parsed !== null && Array.isArray((parsed as { decimos?: unknown }).decimos)
        ? (parsed as { decimos: unknown[] }).decimos
        : null;

    if (!listaCruda) {
      throw new Error("El archivo no contiene una lista válida de décimos.");
    }

    const normalizados: Decimo[] = [];
    let omitidos = 0;

    for (const item of listaCruda) {
      if (typeof item !== "object" || item === null) {
        omitidos += 1;
        continue;
      }

      const bruto = item as Record<string, unknown>;
      const numeroLimpio = typeof bruto.numero === "string" ? bruto.numero.replace(/\D/g, "").padStart(5, "0").slice(0, 5) : "";
      const apuesta = typeof bruto.apuesta === "number" ? redondearImporte(bruto.apuesta) : Number(bruto.apuesta);

      if (!/^\d{5}$/.test(numeroLimpio) || !Number.isFinite(apuesta) || apuesta <= 0) {
        omitidos += 1;
        continue;
      }

      const regalado = Boolean(bruto.regalado);
      const recargoBruto = typeof bruto.recargo === "number" ? bruto.recargo : Number(bruto.recargo ?? 0);
      const recargo = regalado || !Number.isFinite(recargoBruto) ? 0 : redondearImporte(Math.max(0, recargoBruto));
      const premioBruto = typeof bruto.premio === "number" ? bruto.premio : Number(bruto.premio);

      const fechaCompra =
        typeof bruto.fechaCompra === "string" || typeof bruto.fechaCompra === "number" ? new Date(bruto.fechaCompra) : new Date();
      const createdAt = typeof bruto.createdAt === "string" || typeof bruto.createdAt === "number" ? new Date(bruto.createdAt) : new Date();

      normalizados.push({
        id: typeof bruto.id === "string" && bruto.id.trim() ? bruto.id.trim() : generarId(),
        codigoBarras: typeof bruto.codigoBarras === "string" ? bruto.codigoBarras : "",
        numero: numeroLimpio,
        apuesta,
        recargo,
        regalado,
        descripcion: typeof bruto.descripcion === "string" ? bruto.descripcion : "",
        fechaCompra: Number.isNaN(fechaCompra.getTime()) ? new Date() : fechaCompra,
        ganador: Boolean(bruto.ganador),
        premio: Number.isFinite(premioBruto) && premioBruto > 0 ? redondearImporte(premioBruto) : undefined,
        categoriaPremio: typeof bruto.categoriaPremio === "string" && bruto.categoriaPremio ? bruto.categoriaPremio : undefined,
        createdAt: Number.isNaN(createdAt.getTime()) ? new Date() : createdAt,
        updatedAt: new Date(),
      });
    }

    if (modo === "reemplazar") {
      decimos.value = normalizados;
      guardarDecimosLocal();
      actualizarEstadisticas();
      return { importados: normalizados.length, omitidos };
    }

    const idsExistentes = new Set(decimos.value.map((d) => d.id));
    let importados = 0;
    for (const decimo of normalizados) {
      if (idsExistentes.has(decimo.id)) {
        decimo.id = generarId();
      }
      idsExistentes.add(decimo.id);
      decimos.value.push(decimo);
      importados += 1;
    }

    guardarDecimosLocal();
    actualizarEstadisticas();
    return { importados, omitidos };
  };

  /** Inicializar store (cargar datos y configuración al crear) */
  const inicializar = (): void => {
    cargarDecimosLocal();
    const configGuardada = getStored<ConfiguracionApp>(STORAGE_KEYS.CONFIGURACION);
    if (configGuardada) {
      // La fuente de premios se controla exclusivamente desde .env
      const filtroGuardado = configGuardada.premiosFiltro;
      const filtroValido =
        filtroGuardado && FILTROS_PREMIOS_VALIDOS.has(filtroGuardado)
          ? filtroGuardado
          : configGuardada.premiosOcultarPedrea
            ? "sin_pedrea"
            : "todos";
      configuracion.value = {
        ...configuracion.value,
        ...configGuardada,
        premiosFiltro: filtroValido,
        fuentePremios: obtenerFuentePremiosDesdeEnv(),
      };
    }
  };

  inicializar();

  return {
    // State
    decimos,
    configuracion,
    estadisticas,
    filtros,

    // Getters
    todosLosDecimos,
    decimosFiltrados,
    resumenGastos,
    obtenerFiltros,
    hayGanadores,
    decimosGanadores,
    decimosPerdidos,
    totalApostado,
    obtenerConfiguracion,

    // Actions
    actualizarFiltros,
    anyadirDecimo,
    actualizarDecimo,
    eliminarDecimo,
    limpiarTodos,
    guardarDecimosLocal,
    cargarDecimosLocal,
    actualizarEstadisticas,
    actualizarConfiguracion,
    exportarDecimosJson,
    importarDecimosJson,
    inicializar,
  };
});
