/**
 * Parsers puros (sin dependencias de Node) para extraer premios de los HTML
 * oficiales de RTVE y de las tablas provisionales de SELAE.
 * Soporta: premios principales, aproximaciones (a), centenas (c), terminaciones (t), reintegro (r)
 */

export const RTVE_LOTERIA_URLS = [
  "https://www.rtve.es/loterias/loteria-navidad/Loteria_00000.shtml",
  "https://www.rtve.es/loterias/loteria-navidad/Loteria_05000.shtml",
  "https://www.rtve.es/loterias/loteria-navidad/Loteria_10000.shtml",
  "https://www.rtve.es/loterias/loteria-navidad/Loteria_15000.shtml",
  "https://www.rtve.es/loterias/loteria-navidad/Loteria_20000.shtml",
  "https://www.rtve.es/loterias/loteria-navidad/Loteria_25000.shtml",
  "https://www.rtve.es/loterias/loteria-navidad/Loteria_30000.shtml",
  "https://www.rtve.es/loterias/loteria-navidad/Loteria_35000.shtml",
  "https://www.rtve.es/loterias/loteria-navidad/Loteria_40000.shtml",
  "https://www.rtve.es/loterias/loteria-navidad/Loteria_45000.shtml",
  "https://www.rtve.es/loterias/loteria-navidad/Loteria_50000.shtml",
  "https://www.rtve.es/loterias/loteria-navidad/Loteria_55000.shtml",
  "https://www.rtve.es/loterias/loteria-navidad/Loteria_60000.shtml",
  "https://www.rtve.es/loterias/loteria-navidad/Loteria_65000.shtml",
  "https://www.rtve.es/loterias/loteria-navidad/Loteria_70000.shtml",
  "https://www.rtve.es/loterias/loteria-navidad/Loteria_75000.shtml",
  "https://www.rtve.es/loterias/loteria-navidad/Loteria_80000.shtml",
  "https://www.rtve.es/loterias/loteria-navidad/Loteria_85000.shtml",
  "https://www.rtve.es/loterias/loteria-navidad/Loteria_90000.shtml",
  "https://www.rtve.es/loterias/loteria-navidad/Loteria_95000.shtml",
] as const;

export const SELAE_PROVISIONAL_URL = "https://www.loteriasyapuestas.es/es/loteria-nacional/tablas-y-alambres.provisional";

export type LoteriaJson = {
  status: string;
  [numero: string]: string; // Formato: "cantidad|categoría" o solo "cantidad"
};

function limpiarTextoCelda(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec: string) => String.fromCharCode(Number.parseInt(dec, 10)))
    .replace(/&euro;/gi, "€")
    .replace(/&nbsp;/gi, " ")
    .replace(/&ordm;/gi, "º")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extrae el contenido completo de `<table id="millares">` respetando tablas anidadas
 * (las columnas de RTVE contienen sub-tablas `<table>...</table>` por cada millar).
 */
function extraerContenidoTablaMillares(html: string): string | null {
  const matchInicio = html.match(/<table[^>]*\bid=["']?millares["']?[^>]*>/i);
  if (!matchInicio || matchInicio.index === undefined) {
    return null;
  }

  const inicioContenido = matchInicio.index + matchInicio[0].length;
  const regexTagTabla = /<\/?table\b[^>]*>/gi;
  regexTagTabla.lastIndex = inicioContenido;

  let profundidad = 1;
  let match: RegExpExecArray | null;
  while ((match = regexTagTabla.exec(html)) !== null) {
    if (match[0].startsWith("</")) {
      profundidad -= 1;
      if (profundidad === 0) {
        return html.slice(inicioContenido, match.index);
      }
    } else {
      profundidad += 1;
    }
  }

  return html.slice(inicioContenido);
}

/**
 * Parsea el HTML de una página de RTVE siguiendo la lógica del script Python
 * documentado en OBTEN_DATOS_LOTERIA.md.
 * Nota: RTVE incluye filas de tipo "P" (premio directo), "T" (terminación/reintegro) y "PT".
 * Solo se cargan los "P" porque la aplicación ya calcula aproximaciones, terminaciones, centenas y reintegros.
 */
export function parsearHtmlRtve(html: string, diccionario: LoteriaJson): void {
  const contenidoTabla = extraerContenidoTablaMillares(html);
  if (!contenidoTabla) {
    return;
  }

  const filas = [...contenidoTabla.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
  if (filas.length === 0) {
    return;
  }

  for (const fila of filas) {
    const celdas = [...fila[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => limpiarTextoCelda(m[1]));

    if (celdas.length > 1) {
      const numeroRaw = celdas[0].trim();
      const sanitised1 = numeroRaw
        .replace(/\.|€|\u20ac/g, "")
        .trim()
        .padStart(5, "0")
        .slice(0, 5);

      if (celdas.length > 2) {
        const tipoPremioRtve = celdas[1].trim().toUpperCase();
        // Cargar premios directos ("P") y acumulados ("PT": pedrea + terminación/reintegro); omitir solo "T"
        if (tipoPremioRtve !== "P" && tipoPremioRtve !== "PT") {
          continue;
        }

        const premioRaw = celdas[2].trim();
        const sanitised2 = premioRaw
          .replace(/\.|€|\u20ac|Premio/g, "")
          .trim()
          .replace(/\D/g, "");

        if (sanitised1 && sanitised2) {
          diccionario[sanitised1] = tipoPremioRtve === "PT" ? `${sanitised2}|Pedrea + Terminación` : sanitised2;
        }
      }
    } else if (celdas.length === 1 && celdas[0]) {
      const matchNumBold = fila[1].match(/<b[^>]*class=["'][^"']*\bn\b[^"']*["'][^>]*>([\s\S]*?)<\/b>/i);
      const matchPremioBold = fila[1].match(/<b[^>]*class=["'][^"']*\bp\b[^"']*["'][^>]*>([\s\S]*?)<\/b>/i);

      if (matchNumBold && matchPremioBold) {
        const sanitised1 = limpiarTextoCelda(matchNumBold[1])
          .replace(/\.|º|€|\u20ac/g, "")
          .replace(/\D/g, "")
          .padStart(5, "0")
          .slice(0, 5);
        const sanitised2 = limpiarTextoCelda(matchPremioBold[1])
          .replace(/\.|€|\u20ac/g, "")
          .replace(/\D/g, "");

        if (sanitised1 && sanitised2) {
          diccionario[sanitised1] = sanitised2;
        }
        continue;
      }

      const partes = celdas[0].split(/\s+/);
      if (partes.length >= 3 && /^(?:p|pt|t)$/i.test(partes[1])) {
        const tipoTexto = partes[1].toUpperCase();
        if (tipoTexto !== "P" && tipoTexto !== "PT") {
          continue;
        }
        const sanitised1 = partes[0]
          .replace(/\.|º|€|\u20ac/g, "")
          .replace(/\D/g, "")
          .padStart(5, "0")
          .slice(0, 5);
        const sanitised2 = partes[2].replace(/\.|€|\u20ac/g, "").replace(/\D/g, "");

        if (sanitised1 && sanitised2) {
          diccionario[sanitised1] = tipoTexto === "PT" ? `${sanitised2}|Pedrea + Terminación` : sanitised2;
        }
      } else if (partes.length >= 2) {
        const sanitised1 = partes[0]
          .replace(/\.|º|€|\u20ac/g, "")
          .replace(/\D/g, "")
          .padStart(5, "0")
          .slice(0, 5);
        const sanitised2 = partes[partes.length - 1].replace(/\.|€|\u20ac/g, "").replace(/\D/g, "");

        if (sanitised1 && sanitised2) {
          diccionario[sanitised1] = sanitised2;
        }
      }
    }
  }
}

/**
 * Extrae el indicador de tipo de premio (a, c, t, r) del HTML de SELAE.
 * En las tablas provisionales, las celdas pueden contener letras indicativas:
 * - a = aproximación (anterior/posterior a 1º, 2º, 3º)
 * - c = centena (misma centena que 1º, 2º, 3º, 4º)
 * - t = terminación (2 últimas cifras de 1º, 2º, 3º)
 * - r = reintegro (última cifra del 1º)
 */
function extraerIndicadorSelae(htmlCelda: string): string | null {
  // Buscar letras sueltas en la celda (a, c, t, r) que no formen parte del número
  const match = htmlCelda.match(/(?:^|\s)([actr])(?:\s|$|<)/i);
  if (match) {
    return match[1].toLowerCase();
  }
  // También pueden venir en atributos data- o clases
  const matchClass = htmlCelda.match(/class=["'][^"']*\b([actr])\b/);
  if (matchClass) {
    return matchClass[1].toLowerCase();
  }
  return null;
}

/**
 * Extrae los pares número/premio de las tablas provisionales de SELAE.
 * Incluye soporte para indicadores a, c, t, r añadiendo sufijos a las claves
 * o información de categoría en el valor.
 */
export function parsearHtmlSelae(html: string): LoteriaJson {
  const diccionario: LoteriaJson = { status: "4" };

  // Patrón más robusto para celdas de SELAE: <td>...<p>NÚMERO</p>...<span>PREMIO</span>...</td>
  // También capturar posible indicador en la celda
  const coincidencias = html.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi);

  for (const match of coincidencias) {
    const contenidoCelda = match[1];

    // Extraer número del <p>
    const matchNumero = contenidoCelda.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
    if (!matchNumero) continue;

    const numeroTexto = matchNumero[1].replace(/<[^>]+>/g, "").trim();
    if (!numeroTexto || numeroTexto.includes("--")) continue;

    // Extraer premio del <span>
    const matchPremio = contenidoCelda.match(/<span[^>]*>([\s\S]*?)<\/span>/i);
    if (!matchPremio) continue;

    const premioTexto = matchPremio[1].replace(/<[^>]+>/g, "").trim();
    if (!premioTexto || premioTexto.includes("--")) continue;

    // Extraer indicador de tipo (a, c, t, r)
    const indicador = extraerIndicadorSelae(contenidoCelda);

    const numero = numeroTexto.replace(/\D/g, "").padStart(5, "0").slice(0, 5);
    const premio = premioTexto.replace(/\./g, "").replace(/\D/g, "");

    if (numero.length !== 5 || !premio) continue;

    // Construir valor con categoría si hay indicador
    let valor = premio;
    if (indicador) {
      const categorias: Record<string, string> = {
        a: "Aproximación",
        c: "Centena",
        t: "Terminación",
        r: "Reintegro",
      };
      valor = `${premio}|${categorias[indicador]}`;

      // Para el formato Pablo Clemente, también añadir entrada con sufijo
      // (ej. 12345a = aproximación al número 12345)
      // Pero en SELAE el número YA ES el premiado (la aproximación en sí)
      // Así que guardamos con la categoría en el valor
    }

    diccionario[numero] = valor;
  }

  return diccionario;
}
