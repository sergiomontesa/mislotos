/**
 * Endpoint y parser análogo al script Python de OBTEN_DATOS_LOTERIA.md.
 * Consulta las 20 páginas HTML de RTVE, extrae la tabla "millares" y devuelve
 * un JSON con el formato { status: "4", "00001": "2000", ... }.
 */

import type { IncomingMessage, ServerResponse } from "node:http";
import { parsearHtmlRtve, RTVE_LOTERIA_URLS, type LoteriaJson } from "../src/utils/loteriaParsers.ts";

export { parsearHtmlRtve, RTVE_LOTERIA_URLS, type LoteriaJson };

const CACHE_TTL_MS = 60_000;
let cacheDatos: LoteriaJson | null = null;
let cacheTimestamp = 0;

/**
 * Descarga en paralelo las 20 URLs de RTVE y construye el JSON de premios.
 */
export async function obtenerLoteriaDesdeRtve(forzarRefresco = false): Promise<LoteriaJson> {
  const ahora = Date.now();
  if (!forzarRefresco && cacheDatos && ahora - cacheTimestamp < CACHE_TTL_MS) {
    return cacheDatos;
  }

  const diccionario: LoteriaJson = { status: "4" };

  const resultados = await Promise.allSettled(
    RTVE_LOTERIA_URLS.map(async (url) => {
      const respuesta = await fetch(url, {
        headers: {
          "User-Agent": "MisLotos/1.0",
          Accept: "text/html,application/xhtml+xml",
        },
      });
      if (!respuesta.ok) {
        throw new Error(`HTTP ${respuesta.status} en ${url}`);
      }
      return respuesta.text();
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

  cacheDatos = diccionario;
  cacheTimestamp = ahora;
  return diccionario;
}

/**
 * Middleware HTTP para Vite dev y preview en `/api/loteria-navidad.json`.
 */
export function manejarEndpointRtve(req: IncomingMessage, res: ServerResponse, next: () => void): void {
  const [urlSinQuery, query = ""] = (req.url ?? "").split("?");
  if (urlSinQuery !== "/api/loteria-navidad.json" || (req.method && req.method !== "GET")) {
    next();
    return;
  }

  const forzarRefresco = new URLSearchParams(query).get("refresh") === "1";

  void obtenerLoteriaDesdeRtve(forzarRefresco)
    .then((datos) => {
      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.end(JSON.stringify(datos));
    })
    .catch((error: unknown) => {
      const mensaje = error instanceof Error ? error.message : "Error desconocido";
      res.statusCode = 502;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ error: mensaje }));
    });
}
