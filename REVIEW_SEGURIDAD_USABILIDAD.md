# Revisión de Seguridad y Usabilidad - MisLotos

**Fecha:** 22 de diciembre de 2026
**Proyecto:** MisLotos — Gestión de Décimos de Lotería de Navidad
**Stack:** Vue 3 + TypeScript + Vite+ + Pinia + Capacitor 9 + Tailwind CSS 4

---

## 🔒 ANÁLISIS DE SEGURIDAD

### 🟢 Aspectos Positivos (Bien implementados)

| Área                          | Hallazgo       | Detalle                                                                                                                                                                                                                          |
| ----------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Almacenamiento local**      | ✅ Correcto    | Uso de `localStorage` con claves prefijadas (`decimos:*`), manejo de errores `try/catch`, validación al parsear JSON.                                                                                                            |
| **Validación de entrada**     | ✅ Buena       | `moneda.ts`: `sanitizarEntradaImporte()` permite solo dígitos y coma; `parsearImporte()` valida regex estricto `^\d+(?:\.\d{1,2})?$`. En `NuevoDecimo.vue`: `inputmode="numeric"`, `maxlength="5"`, filtro `replace(/\D/g, "")`. |
| **Generación de IDs**         | ✅ Seguro      | `id.ts`: usa `crypto.randomUUID()` en contextos seguros (HTTPS/localhost), fallback con timestamp + random.                                                                                                                      |
| **CORS en endpoints locales** | ✅ Controlado  | `server/rtveLoteria.ts` y `selaeLoteria.ts`: `Access-Control-Allow-Origin: *` solo en endpoints de desarrollo (`/api/loteria-*.json`).                                                                                           |
| **CapacitorHttp en nativo**   | ✅ Correcto    | Uso de `CapacitorHttp` en Android para evitar CORS y problemas de `fetch` en WebView. Headers `User-Agent` personalizados.                                                                                                       |
| **HTTPS en desarrollo**       | ✅ Configurado | `vite.config.ts`: certificados locales `.certs/dev-cert.pem` + `.certs/dev-key.pem` para `server.https`.                                                                                                                         |
| **CSP / Permisos Android**    | ✅ Mínimos     | `AndroidManifest.xml`: solo `INTERNET`. `FileProvider` con `exported="false"` y `grantUriPermissions="true"`.                                                                                                                    |
| **Sanitización HTML**         | ✅ En parsers  | `loteriaParsers.ts`: `limpiarTextoCelda()` elimina tags `<...>`, entidades HTML (`&euro;`, `&nbsp;`, etc.).                                                                                                                      |
| **ProGuard en release**       | ✅ Activado    | `build.gradle`: `minifyEnabled true` + `proguard-rules.pro` (aunque reglas básicas).                                                                                                                                             |

---

### 🟡 Riesgos Medios / Áreas de Mejora

| #      | Área                                                      | Riesgo                                                                                                                                                                                                       | Recomendación                                                                                                                                                                                                                                                                                                                                    |
| ------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **S1** | **CSP (Content Security Policy) ausente**                 | No hay cabecera `Content-Security-Policy` en `vite.config.ts` ni en `index.html`. En producción (APK/WebView), esto expone a XSS si se inyecta contenido malicioso en `localStorage` o en respuestas de API. | Añadir meta tag CSP en `index.html` y configurar headers en `vite.config.ts` (plugin `vite-plugin-csp` o middleware). Ejemplo: `script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://www.rtve.es https://www.loteriasyapuestas.es https://api-loteria.pabloclementeperez.com;`. |
| **S2** | **`localStorage` sin integridad ni cifrado**              | Datos sensibles (números, apuestas, premios) en claro. Cualquier XSS en la app o en el origen (RTVE/SELAE) podría exfiltrarlos.                                                                              | Considerar cifrado simétrico (Web Crypto API) para `localStorage` con clave derivada de PIN/biometría (Capacitor `Keystore`/`SecureStorage`). Mínimo: ofuscar/clavear claves (`decimos:lista` → hash).                                                                                                                                           |
| **S3** | **Importación JSON sin validación de esquema estricta**   | `decimoStore.importarDecimosJson()` valida campos básicos pero acepta cualquier objeto. Un JSON malicioso con campos extra o valores extremos podría causar DoS (memoria) o comportamiento inesperado.       | Usar Zod/Valibot para validar esquema estricto (`Decimo[]` con rangos: `apuesta 0.01–1000`, `numero ^\d{5}$`, `fechaCompra` válida). Limitar tamaño de importación (ej. 10 KB / 500 décimos).                                                                                                                                                    |
| **S4** | **Endpoints `/api/*` sin rate-limiting ni autenticación** | En `vite.config.ts`, los middlewares `manejarEndpointRtve/Selae` responden a cualquier GET. En desarrollo local (`host: true`) expone la IP en red local.                                                    | Añadir rate-limit simple (ej. 30 req/min/IP) y restringir `server.host` a `localhost` salvo que se necesite red local. En producción (APK) no aplica, pero el servidor Vite no debería usarse en prod.                                                                                                                                           |
| **S5** | **`alert()` en `useScanner.ts:250`**                      | Uso de `alert()` nativo bloqueante; en Android WebView puede no mostrarse o comportarse mal. Además, revela stack trace en consola si hay error.                                                             | Reemplazar por `toast.error()` (ya disponible vía `useToast`). Eliminar `console.error` en producción o envolver en `if (import.meta.env.DEV)`.                                                                                                                                                                                                  |
| **S6** | **`navigator.share` con archivos en `Ajustes.vue:34-38`** | `navigator.share({ files: [...] })` requiere `secureContext` (HTTPS) y permiso del usuario. En HTTP local (LAN) falla silenciosamente y cae a clipboard.                                                     | Verificar `navigator.canShare({ files: [archivo] })` antes de llamar. Manejar rechazo del usuario (catch) sin exponer error interno.                                                                                                                                                                                                             |
| **S7** | **Falta de `referrer-policy` y `permissions-policy`**     | No hay control de referrer ni permisos de features (cámara, geolocation, etc.).                                                                                                                              | Añadir en `index.html`: `<meta name="referrer" content="strict-origin-when-cross-origin">` y `Permissions-Policy` header en Vite.                                                                                                                                                                                                                |
| **S8** | **Dependencias desactualizadas / auditoría**              | `package-lock.json` no revisado. Capacitor 9.x, Vue 3.5.x, Vite+ (catálogo).                                                                                                                                 | Ejecutar `pnpm audit` / `vp check` regularmente. Considerar `pnpm audit --fix` y actualizar `@capacitor/*` a latest 9.x.                                                                                                                                                                                                                         |

---

### 🔴 Riesgos Críticos (Ninguno detectado)

> No se han encontrado vulnerabilidades críticas (RCE, SQLi, auth bypass, etc.). La app es **client-side only** (salvo endpoints de dev Vite), sin backend propio, sin autenticación de usuarios, sin base de datos.

---

## ♿ ANÁLISIS DE USABILIDAD Y ACCESIBILIDAD

### 🟢 Aspectos Positivos (Bien implementados)

| Área                                 | Hallazgo          | Detalle                                                                                                                                                                |
| ------------------------------------ | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Diseño responsive / mobile-first** | ✅ Excelente      | `max-w-lg mx-auto`, `pb-22` para `BottomNav` fija, `env(safe-area-inset-*)` en header/footer, `viewport-fit=cover`.                                                    |
| **Tema claro/oscuro**                | ✅ Completo       | Variables CSS `--bg-*`, `--text-*`, `--border-*` + `class="dark"` en `<html>`. Persistencia en `localStorage`. Transiciones suaves.                                    |
| **Diálogos modales nativos**         | ✅ Moderno        | `AppDialog.vue` usa `<dialog>` con `@starting-style`, `::backdrop`, `closedby="any"`, fallback pointer para navegadores sin soporte. `autofocus` en botones de cierre. |
| **Toasts accesibles**                | ✅ Bueno          | `ToastContainer.vue`: `aria-live="polite"`, `role="status"`, pausa en `mouseenter/focusin`, iconos semánticos por tipo, animaciones `TransitionGroup`.                 |
| **Navegación por teclado**           | ✅ Soportado      | `Tab`/`Shift+Tab` en formularios, `Esc` cierra diálogos, `Enter`/`Space` en botones. `inputmode="numeric/decimal"` en inputs numéricos.                                |
| **Etiquetas ARIA**                   | ✅ Presentes      | `aria-label`, `aria-labelledby`, `role="region"`, `sr-only` para labels visuales ocultos.                                                                              |
| **Feedback visual claro**            | ✅ Bueno          | Estados `hover`/`focus`/`disabled` consistentes (anillos `focus:ring-2 focus:ring-amber-500/50`). Colores semánticos (verde=éxito, rojo=error, ámbar=aviso).           |
| **Escaneo de código de barras**      | ✅ Bien integrado | `useScanner.ts`: detección de contexto seguro (HTTPS/localhost), fallback a selector de archivo en web, parsing robusto de formato SELAE (`>` separador, 20 dígitos).  |
| **Internacionalización (es-ES)**     | ✅ Nativa         | `Intl.DateTimeFormat("es-ES")`, `Intl.NumberFormat("es-ES")` con coma decimal. Formato de moneda español en toda la app.                                               |
| **Rendimiento percibido**            | ✅ Bueno          | Lazy-loading de vistas (`() => import(...)`), `computed` reactivas memoizadas, `TransitionGroup` para listas, `requestAnimationFrame` implícito en Vue.                |

---

### 🟡 Mejoras de Usabilidad / Accesibilidad

| #       | Área                                                    | Problema                                                                                                                                                                             | Recomendación                                                                                                                                                                                                          |
| ------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **U1**  | **Contraste en modo claro**                             | Variables `--text-muted: #78716c` sobre `--bg-surface: #ffffff` → ratio 4.3:1 (AA large text ✅, AA normal ❌ 4.5:1). Texto secundario pequeño (`text-[11px]`) puede fallar WCAG AA. | Ajustar `--text-muted` a `#6b5b52` (ratio 5.1:1) o subir tamaño mínimo a `text-xs` (12px). Verificar con herramienta (axe, Lighthouse).                                                                                |
| **U2**  | **Contraste en modo oscuro**                            | `--text-muted: #a89f96` sobre `--bg-surface: #1f1916` → ratio 8.1:1 ✅. Pero `--bg-muted: #2a221d` sobre `--bg-surface` → 1.3:1 (bordes sutiles).                                    | Asegurar bordes visibles (`border-(--border-soft)` usa `#362c26` ratio 3.2:1 ❌). Subir `--border-soft` a `#4a3d35` (ratio 4.5:1).                                                                                     |
| **U3**  | **Foco visible en `select` nativo**                     | Los `<select>` personalizados (`appearance-none`) tienen `focus:ring-2` pero el indicador nativo del navegador puede no verse en alto contraste.                                     | Añadir `outline: 2px solid var(--accent-gold); outline-offset: 2px;` en `:focus-visible` para selects/inputs.                                                                                                          |
| **U4**  | **`inputmode="decimal"` no estándar**                   | `inputmode="decimal"` no existe en spec (valores: `none`, `text`, `decimal` → `numeric` con pattern). En iOS/Safari puede no mostrar teclado óptimo.                                 | Usar `inputmode="numeric" pattern="[0-9]*"` + `type="text"` para importe; o `type="number" step="0.01"` (pero pierde coma decimal española). Mejor: `inputmode="numeric"` + `pattern="[0-9,.]*"` y manejar coma en JS. |
| **U5**  | **Falta `autocomplete` en campos clave**                | `numero` (décimo), `apuesta`, `recargo` no tienen `autocomplete` relevante. `autocomplete="off"` deshabilita gestor de contraseñas pero no sugiere.                                  | Usar `autocomplete="off"` está bien para campos únicos, pero considerar `autocomplete="billing postal-code"` para `numero` (no estándar) o dejar `off`.                                                                |
| **U6**  | **Diálogos sin `inert` para fondo**                     | `<dialog>` nativo ya inerte el fondo, pero fallback pointer en `AppDialog.vue` no añade `inert` a `main`/`nav` si el navegador no soporta `closedby="any"`.                          | En `alPointerDown/Up`, si fallback activo, añadir `document.body.inert = true` al abrir y `false` al cerrar (polyfill `inert` si no nativo).                                                                           |
| **U7**  | **Toasts no persistentes en recarga**                   | `useToast.ts` usa estado en memoria (`ref[]`). Al recargar (F5) o navegar, se pierden.                                                                                               | Si hay toasts críticos (error de red), persistir en `sessionStorage` y restaurar en `onMounted` de `ToastContainer`.                                                                                                   |
| **U8**  | **Falta skeleton/loading en listas**                    | `Dashboard.vue` y `Premios.vue` muestran estado vacío inmediato mientras cargan premios (`comprobando`). Usuario ve "Sin premios cargados" parpadeando.                              | Mostrar `v-if="comprobando"` skeleton (shimmer) en lugar de lista vacía. `Premios.vue` ya tiene `comprobando` del composable.                                                                                          |
| **U9**  | **Botón "Guardar y añadir otro" confuso**               | En `NuevoDecimo.vue`, `Guardar y añadir otro` limpia formulario pero no indica que se guardó. Usuario puede pensar que no hizo nada.                                                 | Añadir toast "Décimo guardado, listo para el siguiente" + animación breve (flash verde) en tarjeta previa.                                                                                                             |
| **U10** | **Ordenación por terminación: UX mejorable**            | En `Dashboard.vue`, `terminacion` ordena solo por último dígito, luego por número completo. Usuario espera ver 0-9 agrupados.                                                        | Cambiar a: agrupar por terminación (0-9), dentro de cada grupo ordenar por número. O añadir "Agrupar por terminación" como vista separada.                                                                             |
| **U11** | **Falta confirmación al salir con cambios sin guardar** | En `NuevoDecimo.vue`, si usuario navega atrás (back button / `BottomNav`) con datos escritos, se pierden sin aviso.                                                                  | Usar `onBeforeRouteLeave` (Vue Router guard) o `window.onbeforeunload` para avisar si `numero`/`apuesta`/`descripcion` tienen contenido.                                                                               |
| **U12** | **Accesibilidad en `BottomNav`**                        | `router-link` con `aria-label` implícito por texto, pero iconos SVG no tienen `aria-hidden="true"` (se leen doblemente).                                                             | Añadir `aria-hidden="true"` a `<component :is="tab.icon" />` y `aria-current="page"` en enlace activo.                                                                                                                 |
| **U13** | **`PaginacionLista.vue` sin `aria-label` en botones**   | Botones "Anterior"/"Siguiente" tienen texto visible, pero iconos `ChevronLeft/Right` deberían ser `aria-hidden`.                                                                     | Añadir `aria-hidden="true"` a iconos. Considerar `aria-disabled` en botones deshabilitados (ya tienen `disabled`).                                                                                                     |
| **U14** | **Falta `lang="es"` en `index.html`**                   | `<html lang="en">` incorrecto para app en español. Afecta lectores de pantalla y SEO.                                                                                                | Cambiar a `<html lang="es">`.                                                                                                                                                                                          |
| **U15** | **`prefers-reduced-motion` parcial**                    | `style.css` lo respeta para diálogos, pero `TransitionGroup` en toasts y animaciones Tailwind (`animate-spin`, `transition-colors`) no.                                              | En `@media (prefers-reduced-motion: reduce)` desactivar `animate-spin`, reducir `transition-duration` global, `TransitionGroup` sin animación.                                                                         |

---

## 🏗️ CALIDAD DE CÓDIGO Y ARQUITECTURA

### 🟢 Puntos Fuertes

| Área                                   | Detalle                                                                                                                                                             |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Composition API + `<script setup>`** | Uso consistente en todos los componentes. `defineProps`/`defineEmits` con tipos TypeScript.                                                                         |
| **Pinia store bien estructurado**      | `decimoStore.ts`: estado reactivo (`ref`), getters (`computed`), acciones separadas, persistencia encapsulada (`getStored`/`setStored`). Inicialización automática. |
| **Composables reutilizables**          | `useScanner`, `useToast`, `useComprobadorPremios`, `useLoteriaService` — singleton pattern con estado reactivo compartido.                                          |
| **Separación de responsabilidades**    | `services/loteriaService.ts` (lógica de negocio), `utils/loteriaParsers.ts` (parsers puros), `server/*.ts` (endpoints Vite).                                        |
| **Tipado estricto**                    | Interfaces en `types/decimo.ts`, `type` para uniones (`FuentePremios`, `CriterioOrden`), `as const` en arrays constantes.                                           |
| **Utilidades puras testeables**        | `moneda.ts`, `id.ts`, `loteriaParsers.ts` sin dependencias de Vue — fáciles de testar con Vitest.                                                                   |
| **Configuración centralizada**         | `capacitor.config.ts`, `vite.config.ts`, `tailwind.config.js`, `variables.gradle` — versión única de verdad.                                                        |
| **Build APK automatizado**             | `scripts/build-apk.mjs` + `vp run build:apk` — sincroniza Capacitor, genera APK debug.                                                                              |

### 🟡 Mejoras de Arquitectura / Código

| #       | Área                                                     | Recomendación                                                                                                                                                                                                                         |
| ------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **C1**  | **Tests unitarios ausentes**                             | No hay `*.test.ts` / `*.spec.ts`. Añadir Vitest para: `moneda.ts`, `id.ts`, `loteriaParsers.ts`, `decimoStore` (acciones), `useComprobadorPremios` (lógica de premios). Configurar `vite.config.ts` `test: { environment: 'jsdom' }`. |
| **C2**  | **Manejo de errores en `loteriaService` mejorable**      | `cargarPremios` captura `Error` genérico. Diferenciar: red (offline), parseo (HTML cambiado), HTTP 4xx/5xx. Exponer `error.code` para UI específica ("Sin conexión", "Formato inesperado", "Servidor caído").                         |
| **C3**  | **Caché de endpoints Vite sin invalidación robusta**     | `CACHE_TTL_MS` fijo (60s/30s). Si RTVE/SELAE cambian HTML, parser falla silenciosamente (devuelve 0 premios). Añadir `version` en respuesta JSON y log de `paginasOk` vs total.                                                       |
| **C4**  | **`useComprobadorPremios` hace demasiadas cosas**        | 296 líneas: carga, parsing, actualización store, toasts, timer, fake env. Separar en: `usePremiosLoader` (carga), `usePremiosChecker` (verificación vs store), `useAutoChecker` (timer).                                              |
| **C5**  | **`decimoStore` muta estado en bucle (líneas 167-173)**  | `for (const decimo of decimoStore.todosLosDecimos) { decimoStore.actualizarDecimo(...) }` dispara reactividad N veces. Mejor: `decimos.value = decimos.value.map(...)` + `guardarDecimosLocal()` una vez.                             |
| **C6**  | **`parsearPremiosFakeEnv` acoplado a `import.meta.env`** | Difícil de testar. Extraer a función pura `parseFakePremios(env: Record<string,string>)` y pasar `import.meta.env` solo en punto de uso.                                                                                              |
| **C7**  | **Falta `eslint.config.js` / `oxlintrc` explícito**      | `vite.config.ts` usa `vite-plus/oxlint-plugin` pero no hay config propia. Añadir reglas: `no-console` (warn en prod), `no-unused-vars`, `prefer-const`, `vue/require-explicit-emits`.                                                 |
| **C8**  | **`android/variables.gradle` versiones fijadas**         | `compileSdkVersion = 37`, `targetSdkVersion = 37` (Android 14). Google Play requiere **targetSdk 34+** (actual 37 ✅), pero revisar cada 6 meses. `androidxWebkitVersion = '1.17.1'` — verificar CVE.                                 |
| **C9**  | **`proguard-rules.pro` casi vacío**                      | En release, ProGuard ofusca pero no preserva nombres de clases Capacitor/JS interface. Añadir: `-keep class com.getcapacitor.** { *; }`, `-keepclassmembers class * { @android.webkit.JavascriptInterface <methods>; }`.              |
| **C10** | **`scripts/build-apk.mjs` no verifica firma**            | Genera `app-debug.apk` (firma debug). Para Play Store necesitas `assembleRelease` + `jarsigner` + `apksigner` con keystore propio. Documentar proceso de release.                                                                     |

---

## 📋 PLAN DE ACCIÓN PRIORIZADO

### 🔴 Crítico (Hacer ya)

1. **S1** — Añadir CSP (`Content-Security-Policy`) en `index.html` y Vite.
2. **S3** — Validar importación JSON con Zod/Valibot + límite de tamaño.
3. **U14** — Cambiar `<html lang="en">` a `<html lang="es">`.

### 🟠 Alto (Esta semana)

4. **S2** — Cifrar `localStorage` (Web Crypto + Capacitor SecureStorage en nativo).
5. **S4** — Rate-limit en endpoints `/api/*` + restringir `host: true` a `localhost` en dev.
6. **U1/U2** — Ajustar contraste WCAG AA (variables CSS `--text-muted`, `--border-soft`).
7. **U6** — Añadir `inert` polyfill para diálogos en navegadores sin `closedby="any"`.
8. **U11** — Guard `onBeforeRouteLeave` en `NuevoDecimo.vue` para cambios sin guardar.
9. **C5** — Optimizar actualización masiva en `useComprobadorPremios` (batch update).
10. **C9** — Completar `proguard-rules.pro` para release.

### 🟡 Medio (Próximo sprint)

11. **U3/U4/U5** — Mejorar foco visible, `inputmode` correcto, `autocomplete`.
12. **U8** — Skeletons de carga en `Dashboard.vue`/`Premios.vue`.
13. **U12/U13** — `aria-hidden` en iconos `BottomNav` y `PaginacionLista`.
14. **U15** — Respetar `prefers-reduced-motion` globalmente.
15. **C1** — Añadir tests unitarios (Vitest) para utils y store.
16. **C2** — Tipificar errores en `loteriaService` (red/parse/HTTP).
17. **C3** — Versionado en caché de endpoints + logs de parsing.
18. **C4** — Refactor `useComprobadorPremios` en composables menores.
19. **C6** — Desacoplar `parsearPremiosFakeEnv` de `import.meta.env`.
20. **C7** — Configurar Oxlint/ESLint explícito.
21. **C10** — Documentar proceso de firma release APK.

### 🟢 Bajo (Backlog)

22. **S6** — `navigator.canShare` check antes de `navigator.share`.
23. **S7** — `referrer-policy` + `permissions-policy` headers.
24. **S8** — Auditoría dependencias (`pnpm audit` mensual).
25. **U7** — Persistir toasts críticos en `sessionStorage`.
26. **U9** — Feedback visual "Guardar y añadir otro".
27. **U10** — Agrupación real por terminación.

---

## 🛠️ HERRAMIENTAS RECOMENDADAS PARA VERIFICACIÓN CONTINUA

| Herramienta                  | Uso                                           | Comando                                                                          |
| ---------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------- |
| **Lighthouse CI**            | Auditoría automatizada (perf, a11y, SEO, PWA) | `npx lhci autorun` en CI                                                         |
| **axe-core / @axe-core/vue** | Tests de accesibilidad en componentes         | `import { axe } from 'axe-core';` en tests                                       |
| **Pa11y**                    | CI a11y regression                            | `npx pa11y-ci`                                                                   |
| **pnpm audit / npm audit**   | Vulnerabilidades de dependencias              | `pnpm audit --prod`                                                              |
| **OWASP ZAP**                | Escaneo seguridad app web (endpoints Vite)    | `docker run -t owasp/zap2docker-stable zap-baseline.py -t http://localhost:8888` |
| **Vitest + @vue/test-utils** | Tests unitarios / integración                 | `vp test` (configurar en `vite.config.ts`)                                       |
| **TypeScript strict**        | Ya activo (`tsconfig.json`)                   | `vue-tsc --noEmit`                                                               |
| **Oxlint**                   | Lint rápido (ya en `vp check`)                | `vp lint`                                                                        |

---

## 📝 NOTAS ADICIONALES

1. **La app no tiene backend propio** — la superficie de ataque es mínima (client-side + endpoints Vite solo en dev). El mayor riesgo es **XSS vía `localStorage` o respuestas de API externas** (RTVE/SELAE/Pablo Clemente). CSP + validación estricta mitigan esto.

2. **En Android (Capacitor)**, el WebView hereda la seguridad del sistema. `android:allowBackup="true"` permite backup ADB de `localStorage` — considerar `allowBackup="false"` o cifrar datos sensibles.

3. **El parser de RTVE/SELAE es frágil** — depende de estructura HTML externa. Si cambian el markup, la app falla silenciosamente (0 premios). Añadir tests de integración con snapshots HTML de ejemplo y alerta si `paginasOk < 20` (RTVE) o `diccionario` vacío (SELAE).

4. **Variables de entorno `.env`** — `VITE_LOTERIA_FAKE_PREMIO_*` se inyectan en build (`import.meta.env`). No commitear `.env` con datos reales. Usar `.env.example` documentado.

5. **Accesibilidad** — La base es sólida (ARIA, semántica, foco, motion). Pequeños ajustes de contraste y `aria-hidden` elevan a WCAG 2.1 AA completo.

---

_Generado automáticamente tras revisión completa del código fuente. Para dudas o implementación de mejoras, consultar cada punto referenciado._
