/**
 * Utilidades para el parseo y formateo de importes en formato español (coma decimal).
 */

const formateadorEspanol = new Intl.NumberFormat("es-ES", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const formateadorEspanolDosDecimales = new Intl.NumberFormat("es-ES", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Redondea un importe a 2 decimales evitando imprecisiones de coma flotante.
 */
export function redondearImporte(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

/**
 * Normaliza una cadena escrita por el usuario para permitir solo dígitos
 * y una coma decimal española con hasta 2 decimales.
 * Convierte el punto decimal en coma automáticamente.
 */
export function sanitizarEntradaImporte(entrada: string): string {
  const conComa = entrada.replace(/\./g, ",").replace(/[^\d,]/g, "");
  const indiceComa = conComa.indexOf(",");

  if (indiceComa === -1) {
    return conComa;
  }

  const parteEntera = conComa.slice(0, indiceComa) || "0";
  const parteDecimal = conComa
    .slice(indiceComa + 1)
    .replace(/,/g, "")
    .slice(0, 2);

  return `${parteEntera},${parteDecimal}`;
}

/**
 * Convierte una cadena con coma (o punto) decimal a número.
 * Devuelve null si la cadena está vacía o no representa un número válido.
 */
export function parsearImporte(valor: string): number | null {
  const limpio = valor.trim().replace(",", ".");
  if (!limpio || limpio === ".") {
    return null;
  }

  if (!/^\d+(?:\.\d{1,2})?$/.test(limpio)) {
    return null;
  }

  const numero = Number(limpio);
  if (!Number.isFinite(numero)) {
    return null;
  }

  return redondearImporte(numero);
}

/**
 * Importe mínimo exento de impuestos en premios de lotería (40.000 €).
 */
export const MINIMO_EXENTO_IMPUESTOS = 40000;

/**
 * Porcentaje de retención fiscal aplicable sobre la parte que excede el mínimo exento (20%).
 */
export const TIPO_IMPOSITIVO_PREMIO = 0.2;

/**
 * Calcula el importe neto de un premio tras aplicar el 20 % de impuestos
 * únicamente sobre la cantidad que supera los 40.000 € exentos.
 */
export function calcularPremioTrasImpuestos(importeBruto: number): number {
  if (!Number.isFinite(importeBruto) || importeBruto <= 0) {
    return 0;
  }
  if (importeBruto <= MINIMO_EXENTO_IMPUESTOS) {
    return redondearImporte(importeBruto);
  }
  const baseImponible = importeBruto - MINIMO_EXENTO_IMPUESTOS;
  const retencion = baseImponible * TIPO_IMPOSITIVO_PREMIO;
  return redondearImporte(importeBruto - retencion);
}

/**
 * Formatea un importe numérico usando la coma decimal española (ej. 2,5 o 20).
 */
export function formatearImporte(valor: number, forzarDosDecimales = false): string {
  const redondeado = redondearImporte(valor);
  return forzarDosDecimales ? formateadorEspanolDosDecimales.format(redondeado) : formateadorEspanol.format(redondeado);
}
