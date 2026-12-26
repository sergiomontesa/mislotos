# 📋 Cómo Obtener, Parsear y Comprobar los Premios de la Lotería de Navidad

Este documento describe todas las fuentes de datos, formatos y mecanismos que utiliza **MisLotos** para obtener los números premiados del Sorteo Extraordinario de Lotería de Navidad, tanto en navegador web como en Android (APK).

---

## 🧭 Fuentes de Datos Disponibles en MisLotos

La aplicación permite configurar **5 fuentes de premios** mediante `VITE_LOTERIA_FUENTE_PREMIOS` en `.env` (con comprobación manual o automática cada **1, 5, 15 o 30 minutos**):

| Fuente                       | Origen                                                                               | Uso principal                                                                    | Dónde se ejecuta                                                                              |
| ---------------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| **Pablo Clemente** (`pablo`) | `https://api-loteria.pabloclementeperez.com/output/LoteriaNavidad.json`              | JSON consolidado listo para consultar (con respaldo automático a RTVE si falla)  | Cliente (`fetch`) + fallback RTVE                                                             |
| **Propio (RTVE)** (`rtve`)   | Las 20 páginas oficiales de RTVE (`Loteria_00000.shtml` – `Loteria_95000.shtml`)     | Extracción directa de la tabla `millares` (premios `P`, `PT` y principales)      | Web: `/api/loteria-navidad.json` (`server/rtveLoteria.ts`)<br>Android: `CapacitorHttp` nativo |
| **SELAE (Tablas)** (`selae`) | `https://www.loteriasyapuestas.es/es/loteria-nacional/tablas-y-alambres.provisional` | Seguimiento en directo de las bolas cantadas en las **10 tablas y sus alambres** | Web: `/api/loteria-selae.json` (`server/selaeLoteria.ts`)<br>Android: `CapacitorHttp` nativo  |
| **Fake (Pruebas)** (`fake`)  | Variables `VITE_LOTERIA_FAKE_PREMIO_*` en `.env` (o `public/api/loteria-fake.json`)  | Pruebas locales controladas de premios, pedreas y terminaciones                  | Inyectado en compilación (`.env`) o `/api/loteria-fake.json`                                  |
| **JSON local** (`json`)      | Fichero `.json` ubicado en `src/config/` (`VITE_LOTERIA_PREMIOS_JSON_FILE`)          | Carga offline desde una exportación previa de premios (ideal tras el sorteo)     | Empaquetado en `src/config/*.json` (Web y Android)                                            |

### Variables de control en `.env`

- `VITE_LOTERIA_SORTEO_FINALIZADO`: si es `true`, bloquea el refresco manual/automático y carga automáticamente los premios desde `VITE_LOTERIA_PREMIOS_JSON_FILE` al arrancar.
- `VITE_LOTERIA_PERMITIR_IMPORTAR_PREMIOS`: si es `true`, habilita la tarjeta de importación manual de premios en **Ajustes**.
- `VITE_LOTERIA_PREMIOS_JSON_FILE`: nombre del fichero `.json` dentro de `src/config/` (por ejemplo `mislotos-premios-2026.json`).

---

## 1️⃣ Fuente RTVE (20 URLs oficiales)

El sorteo abarca del `00000` al `99999` (100.000 números). RTVE los divide en **20 páginas** de 5.000 números cada una ($100.000 / 5.000 = 20$):

```text
https://www.rtve.es/loterias/loteria-navidad/Loteria_00000.shtml
https://www.rtve.es/loterias/loteria-navidad/Loteria_05000.shtml
https://www.rtve.es/loterias/loteria-navidad/Loteria_10000.shtml
https://www.rtve.es/loterias/loteria-navidad/Loteria_15000.shtml
https://www.rtve.es/loterias/loteria-navidad/Loteria_20000.shtml
https://www.rtve.es/loterias/loteria-navidad/Loteria_25000.shtml
https://www.rtve.es/loterias/loteria-navidad/Loteria_30000.shtml
https://www.rtve.es/loterias/loteria-navidad/Loteria_35000.shtml
https://www.rtve.es/loterias/loteria-navidad/Loteria_40000.shtml
https://www.rtve.es/loterias/loteria-navidad/Loteria_45000.shtml
https://www.rtve.es/loterias/loteria-navidad/Loteria_50000.shtml
https://www.rtve.es/loterias/loteria-navidad/Loteria_55000.shtml
https://www.rtve.es/loterias/loteria-navidad/Loteria_60000.shtml
https://www.rtve.es/loterias/loteria-navidad/Loteria_65000.shtml
https://www.rtve.es/loterias/loteria-navidad/Loteria_70000.shtml
https://www.rtve.es/loterias/loteria-navidad/Loteria_75000.shtml
https://www.rtve.es/loterias/loteria-navidad/Loteria_80000.shtml
https://www.rtve.es/loterias/loteria-navidad/Loteria_85000.shtml
https://www.rtve.es/loterias/loteria-navidad/Loteria_90000.shtml
https://www.rtve.es/loterias/loteria-navidad/Loteria_95000.shtml
```

### Cómo se parsea en la app (`src/utils/loteriaParsers.ts`)

`parsearHtmlRtve()` replica la lógica del script Python original de [Pablo Clemente Pérez](https://pabloclementeperez.wordpress.com/2023/12/31/pesadilla-antes-de-navidad-con-la-app-de-la-loteria/):

1. Localiza la tabla `<table id="millares">`.
2. Omite la primera fila de cabecera (`rows[1:]`).
3. Para cada fila:
   - Si tiene varias columnas `<td>`, extrae el número de la primera columna (limpiando `.` y `€`, normalizado con `padStart(5, "0")`) y el premio en euros por billete de la tercera columna (`celdas[2]`).
   - Si viene en una sola celda `<td>`, separa por espacios el número y el importe.
4. En servidor Vite (`server/rtveLoteria.ts`) se expone en `/api/loteria-navidad.json` con caché de 60 s (se salta con `?refresh=1` en comprobaciones manuales). En Android se consulta directamente con `CapacitorHttp` para evitar CORS y errores 404 de rutas relativas.

### Script Python de referencia (para generar un JSON estático)

Si prefieres generar `LoteriaNavidad.json` offline para alojarlo en un servidor o GitHub Pages:

```bash
pip3 install requests beautifulsoup4
```

```python
import requests
from bs4 import BeautifulSoup
import json
import re

my_dictionary = {"status": "4"}
jsonFileName = "LoteriaNavidad.json"

urls = [
    f"https://www.rtve.es/loterias/loteria-navidad/Loteria_{i:05d}.shtml"
    for i in range(0, 100000, 5000)
]

def parse_loteria_webpage(url):
    requests.packages.urllib3.disable_warnings(requests.packages.urllib3.exceptions.InsecureRequestWarning)
    response = requests.get(url, verify=False)
    if response.status_code != 200:
        print(f"❌ Error al fetch {url}: Status {response.status_code}")
        return

    soup = BeautifulSoup(response.text, "html.parser")
    table = soup.find("table", id="millares")
    if not table:
        return

    rows = table.find_all("tr")
    for row in rows[1:]:
        row_data = [td.text.strip() for td in row.find_all("td")]
        if len(row_data) > 2:
            sanitised1 = row_data[0].replace(".", "").replace("€", "").replace("\u20ac", "").strip().zfill(5)[:5]
            sanitised2 = re.sub(r"\D", "", row_data[2].replace(".", "").replace("€", "").replace("\u20ac", "").replace("Premio", ""))
            if sanitised1 and sanitised2:
                my_dictionary[sanitised1] = sanitised2
        elif len(row_data) == 1:
            partes = row_data[0].split()
            if len(partes) >= 2:
                sanitised1 = re.sub(r"\D", "", partes[0].replace(".", "").replace("º", "").replace("\u20ac", ""))[:5].zfill(5)
                sanitised2 = re.sub(r"\D", "", partes[1].replace(".", "").replace("€", "").replace("\u20ac", ""))
                if sanitised1 and sanitised2:
                    my_dictionary[sanitised1] = sanitised2

for i, url in enumerate(urls, 1):
    print(f"[{i}/{len(urls)}] Procesando: {url}")
    parse_loteria_webpage(url)

with open(jsonFileName, "w", encoding="utf-8") as file:
    json.dump(my_dictionary, file, indent=2, ensure_ascii=False)
    file.write("\n")

print(f"✅ Archivo creado: {jsonFileName} ({len(my_dictionary) - 1} números)")
```

---

## 2️⃣ Fuente SELAE — Tablas y Alambres Provisionales (en directo)

URL oficial de Loterías y Apuestas del Estado durante la celebración del sorteo:

```text
https://www.loteriasyapuestas.es/es/loteria-nacional/tablas-y-alambres.provisional
```

### Estructura de la página

- El sorteo se organiza en **10 tablas** (tableros), cada una dividida en **alambres** que se van rellenando por orden de salida de las bolas.
- Cada celda ya cantada tiene la estructura HTML:

```html
<td>
  <p>38726</p>
  <br />
  <span>1.000</span> &#x20ac;
</td>
```

- Las celdas aún vacías contienen `--` en `<p>` y `<span>`.

### Cómo se parsea en la app (`parsearHtmlSelae` en `src/utils/loteriaParsers.ts`)

1. Recorre todas las celdas `<td>` con `<p>...</p>` y `<span>...</span>`.
2. Descarta las celdas pendientes (`--`).
3. Normaliza el número a 5 dígitos (`padStart(5, "0")`) y limpia los puntos de miles del importe por billete (`1.000` → `"1000"`).
4. En web se sirve desde `/api/loteria-selae.json` (`server/selaeLoteria.ts`, caché 30 s, refresco forzado con `?refresh=1`). En Android usa `CapacitorHttp` directamente.

---

## 3️⃣ Fuente Fake para Pruebas (`.env`)

Para probar premios mayores, pedreas o reintegros sin depender de internet o de datos reales, puedes configurar variables en el fichero `.env` de la raíz del proyecto:

```env
# Formato: VITE_LOTERIA_FAKE_PREMIO_<ID>=numero:premio_por_billete
# Opcionalmente puedes añadir "|Categoría" tras el importe
VITE_LOTERIA_FAKE_PREMIO_71250=71250:4000000
VITE_LOTERIA_FAKE_PREMIO_51026=51026:2000
VITE_LOTERIA_FAKE_PREMIO_03456=03456:1000|Pedrea
VITE_LOTERIA_FAKE_PREMIO_12345=12345:1250000
VITE_LOTERIA_FAKE_PREMIO_11111=11111:0
```

- También se admite `VITE_LOTERIA_FAKE_PREMIOS=num1:premio1,num2:premio2` o un JSON.
- Si no hay variables en `.env`, se usa `public/api/loteria-fake.json` (`/api/loteria-fake.json`).
- Tras modificar `.env`, reinicia `vp dev` (o vuelve a ejecutar `vp run build` y `vp exec cap sync android` si compilas el APK).

---

## 4️⃣ Formato JSON Unificado y Tabla Oficial de Premios

Todas las fuentes devuelven o se normalizan al mismo formato JSON:

```json
{
  "status": "4",
  "71250": "4000000",
  "12345": "1250000",
  "03456": "1000",
  "11111": "0"
}
```

- **Clave**: número de 5 dígitos (`"00000"`–`"99999"`).
- **Valor**: importe del premio **por billete/serie completa (200 €)** en euros sin decimales ni puntos, o `"cantidad|Categoría"`.

### Tabla oficial configurada (`src/config/premiosNavidad.json`)

La app identifica automáticamente la categoría de cada premio consultando `src/config/premiosNavidad.json`:

| Premio por serie (200 €) | Premio por décimo (20 €) | Categoría              | Cantidad en el sorteo |
| ------------------------ | ------------------------ | ---------------------- | --------------------- |
| `4.000.000 €`            | `400.000 €`              | El Gordo (1.er premio) | 1                     |
| `1.250.000 €`            | `125.000 €`              | 2.º premio             | 1                     |
| `500.000 €`              | `50.000 €`               | 3.er premio            | 1                     |
| `200.000 €`              | `20.000 €`               | 4.º premio             | 2                     |
| `60.000 €`               | `6.000 €`                | 5.º premio             | 8                     |
| `1.000 €`                | `100 €`                  | Pedrea                 | 1.794                 |
| `200 €`                  | `20 €`                   | Reintegro              | 9.999                 |

### Cálculo proporcional por décimo

Cada décimo guardado puede tener cualquier importe jugado (por ejemplo `20 €`, `10 €`, `6 €`, `2,50 €`), además de un **recargo** opcional o estar marcado como **regalado**:

$$\text{premioDécimo} = \frac{\text{premioBillete}}{200} \times \text{apuesta}$$

- El **recargo** suma al dinero invertido, pero **no** multiplica el premio obtenido.
- Si el décimo está marcado como **regalado**, aporta `0 €` al dinero invertido, pero sí acumula premio si resulta premiado.
- En cada comprobación (`useComprobadorPremios.ts`), se borran los premios anteriores de todos los décimos y se vuelven a calcular desde cero.
- Los premios cargados o importados se persisten en `localStorage` para conservarlos entre recargas (y pueden exportarse/importarse en **Ajustes** con el esquema `version: 2`, que incluye `fuente`, `estadoSorteo`, `totalPremios`, `importeBillete`, `importeDecimo`, `categoria` y `tipoPremio`).
