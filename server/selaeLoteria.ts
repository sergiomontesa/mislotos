/**
 * Endpoint y parser para las tablas provisionales de SELAE:
 * https://www.loteriasyapuestas.es/es/loteria-nacional/tablas-y-alambres.provisional
 */

import type { IncomingMessage, ServerResponse } from "node:http";
import { parsearHtmlSelae, SELAE_PROVISIONAL_URL, type LoteriaJson } from "../src/utils/loteriaParsers.ts";

export { parsearHtmlSelae, SELAE_PROVISIONAL_URL };

const CACHE_TTL_MS = 30_000;
let cacheSelae: LoteriaJson | null = null;
let cacheSelaeTimestamp = 0;

/**
 * Descarga las tablas provisionales de SELAE y devuelve el JSON normalizado.
 */
export async function obtenerLoteriaDesdeSelae(forzarRefresco = false): Promise<LoteriaJson> {
  const ahora = Date.now();
  if (!forzarRefresco && cacheSelae && ahora - cacheSelaeTimestamp < CACHE_TTL_MS) {
    return cacheSelae;
  }

  const respuesta = await fetch(SELAE_PROVISIONAL_URL, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; MisLotos/1.0)",
      Accept: "text/html,application/xhtml+xml",
    },
  });

  if (!respuesta.ok) {
    throw new Error(`HTTP ${respuesta.status} al consultar SELAE.`);
  }

  const html = await respuesta.text();
  const diccionario = parsearHtmlSelae(html);

  cacheSelae = diccionario;
  cacheSelaeTimestamp = ahora;
  return diccionario;
}

/**
 * Middleware HTTP para Vite dev y preview en `/api/loteria-selae.json`.
 */
export function manejarEndpointSelae(req: IncomingMessage, res: ServerResponse, next: () => void): void {
  const [urlSinQuery, query = ""] = (req.url ?? "").split("?");
  if (urlSinQuery !== "/api/loteria-selae.json" || (req.method && req.method !== "GET")) {
    next();
    return;
  }

  const forzarRefresco = new URLSearchParams(query).get("refresh") === "1";

  void obtenerLoteriaDesdeSelae(forzarRefresco)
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
