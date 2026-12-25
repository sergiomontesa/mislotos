/**
 * Tipos para la gestión de décimos de Navidad
 * Definido según estándares de Jakarta EE 10 con TypeScript
 */

/**
 * Tipos de premio según la normativa oficial de Lotería de Navidad
 */
export type TipoPremio =
  | "principal" // 1º, 2º, 3º, 4º, 5º premio
  | "aproximacion" // Anterior/posterior a 1º, 2º, 3º
  | "terminacion" // 2 últimas cifras de 1º, 2º, 3º
  | "centena" // Misma centena (3 primeras cifras) de 1º, 2º, 3º, 4º
  | "pedrea" // 1.794 números
  | "reintegro"; // Última cifra del 1º premio

/**
 * Referencia al premio principal del que deriva una aproximación/terminación/centena
 */
export type PremioReferencia = "1er_premio" | "2do_premio" | "3er_premio" | "4to_premio_1" | "4to_premio_2";

/**
 * Interface para representar un décimo de lotería
 */
export interface Decimo {
  id: string;
  codigoBarras: string;
  numero: string;
  apuesta: number;
  recargo?: number;
  regalado?: boolean;
  descripcion: string;
  fechaCompra: Date;
  ganador: boolean;
  premio?: number;
  categoriaPremio?: string;
  tipoPremio?: TipoPremio; // Nuevo: tipo de premio (principal, aproximación, etc.)
  premioReferencia?: PremioReferencia; // Nuevo: a qué premio principal está asociado
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Estado del décimo (usado para filtros)
 */
export type EstadoDecimo = "activo" | "ganado" | "perdido" | "pendiente";

/**
 * Resumen financiero de los décimos
 */
export interface ResumenGastos {
  totalInvertido: number;
  totalGanado: number;
  balance: number;
  cantidadDecimos: number;
  porcentajeGanados: number;
  porcentajePerdidos: number;
}

/**
 * Filtros para búsqueda de décimos
 */
export interface FiltrosDecimo {
  ganador?: boolean;
  apuestaMinima?: number;
  apuestaMaxima?: number;
  fechaDesde?: Date;
  fechaHasta?: Date;
  searchQuery?: string;
}

/**
 * Resultado del escaneo de código de barras
 */
export interface ResultadoScan {
  success: boolean;
  data?: string;
  error?: string;
}

/**
 * Fuente de datos para la comprobación de premios
 */
export type FuentePremios = "pablo" | "rtve" | "selae" | "fake" | "json";

/**
 * Criterio de ordenación del listado de décimos
 */
export type CriterioOrden = "reciente" | "numero" | "terminacion" | "apuesta" | "premiado";

/**
 * Criterio de ordenación del listado de premios
 */
export type CriterioOrdenPremios = "importe" | "numero" | "terminacion";

/**
 * Filtro de tipo de premios en el listado de premios
 */
export type FiltroPremios =
  | "todos"
  | "sin_pedrea"
  | "principal"
  | "aproximacion"
  | "terminacion"
  | "centena"
  | "pedrea"
  | "reintegro"
  | "propios";

/**
 * Configuración de la aplicación
 */
export interface ConfiguracionApp {
  moneda: "EUR" | "USD" | "GBP";
  temaOscuro: boolean;
  notificacionesActivadas: boolean;
  sonidoScanner: boolean;
  backupAutomatico: boolean;
  urlPremios: string;
  fuentePremios: FuentePremios;
  intervaloComprobacionMinutos: number;
  ordenCriterio: CriterioOrden;
  ordenAscendente: boolean;
  premiosOrdenCriterio: CriterioOrdenPremios;
  premiosOrdenAscendente: boolean;
  premiosTamanyoPagina: number;
  premiosOcultarPedrea: boolean;
  premiosFiltro?: FiltroPremios;
}

/**
 * Estadísticas de uso
 */
export interface EstadisticasApp {
  totalDecimosLeidos: number;
  totalGanados: number;
  totalPerdidos: number;
  promedioApuesta: number;
  mejorMes: string;
  peorMes: string;
}

/**
 * Evento de scanner
 */
export interface EventoSensor {
  hasPermission: boolean;
  isScanning: boolean;
  error?: string;
}
