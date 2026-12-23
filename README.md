# MisLotos — Gestión de Décimos de Lotería de Navidad

Aplicación web y móvil (Android vía Capacitor) para llevar el control de tus décimos de Lotería de Navidad: registro de números y apuestas, escaneo de códigos de barras, seguimiento de décimos premiados y estadísticas.

---

## Características principales

- **Panel principal compacto**: resumen de inversión, ganado, balance y porcentaje de premiados, con búsqueda por número/nota y filtro de premiados.
- **Alta rápida de décimos**: vista previa de 5 dígitos estilo boleto, botones rápidos de importe (`20 €`, `10 €`, `5 €`, `2 €`) y escáner integrado.
- **Escaneo de códigos de barras**: soporte nativo en Android y cámara web mediante `@capacitor/barcode-scanner`.
- **Diálogos y avisos modernos**: modales nativos (`<dialog>`) cerrables con `Esc`, botón o clic fuera, y notificaciones tipo _toast_ cerrables manualmente.
- **Resumen y estadísticas**: KPIs de cartera, distribución gráfica de resultados, apuesta media y borrado completo con confirmación.
- **Modo claro / oscuro** y persistencia local automática en `localStorage`.

---

## Stack tecnológico

- **Vue 3** (`<script setup lang="ts">`, Composition API)
- **TypeScript**
- **Vite+** (`vp` — dev, build, check, lint con Oxlint y formato con Oxfmt)
- **Pinia** (gestión de estado y persistencia local)
- **Vue Router 4**
- **Tailwind CSS 4** (`@tailwindcss/vite`)
- **Lucide Vue** (`@lucide/vue`)
- **Capacitor 9** (`@capacitor/android`, `@capacitor/barcode-scanner`)

---

## Requisitos previos

- **Node.js** >= 22.x
- **pnpm** >= 10.x y **Vite+** (`vp`)
- Para compilar APK en Android:
  - **Java JDK 21**
  - **Android SDK** (`platform-tools`, `platforms;android-37.0`, `build-tools`)

---

## Instalación y desarrollo

```bash
# Instalar dependencias
vp install

# Iniciar servidor de desarrollo
vp run dev

# Comprobar formato, lint y tipos
vp check

# Corregir formato automáticamente
vp check --fix

# Compilar para producción (genera dist/)
vp run build

# Previsualizar build de producción
vp run preview
```

---

## Estructura del proyecto

```text
mislotos/
├── android/                  # Proyecto nativo Android (Capacitor + Gradle)
├── src/
│   ├── components/
│   │   ├── AppDialog.vue     # Diálogo modal nativo cerrable
│   │   ├── BottomNav.vue     # Barra de navegación inferior móvil
│   │   ├── DecimoCard.vue    # Tarjeta compacta de décimo
│   │   └── ToastContainer.vue# Contenedor de avisos toast cerrables
│   ├── composables/
│   │   ├── useScanner.ts     # Integración con @capacitor/barcode-scanner
│   │   └── useToast.ts       # Gestión de notificaciones toast
│   ├── router/
│   │   └── index.ts          # Rutas (/, /nuevo, /estadisticas)
│   ├── services/
│   │   └── loteriaService.ts # Consulta y verificación de premios
│   ├── stores/
│   │   └── decimoStore.ts    # Store Pinia con persistencia en localStorage
│   ├── types/
│   │   ├── decimo.ts         # Tipos e interfaces del dominio
│   │   └── index.ts
│   ├── utils/
│   │   └── id.ts             # Generador de IDs compatible con HTTP local
│   ├── views/
│   │   ├── Dashboard.vue     # Panel principal y gestión de décimos
│   │   ├── NuevoDecimo.vue   # Formulario de alta de décimos
│   │   └── Estadisticas.vue  # Resumen y métricas
│   ├── App.vue               # Shell principal, cabecera y tema
│   ├── main.ts               # Punto de entrada
│   └── style.css             # Configuración Tailwind CSS 4 y estilos base
├── capacitor.config.ts       # Configuración de Capacitor (webDir: 'dist')
├── vite.config.ts            # Configuración de Vite+
└── package.json
```

---

## Generar APK para Android

1. Compila la aplicación web y sincroniza los recursos con Android:
   ```bash
   vp run build
   vp exec cap sync android
   ```
2. Asegúrate de tener `android/local.properties` apuntando a tu Android SDK (por ejemplo en Windows):
   ```properties
   sdk.dir=C\:\\Users\\<tu-usuario>\\AppData\\Local\\Android\\Sdk
   ```
3. Genera el APK de depuración con Gradle:
   ```bash
   cd android
   ./gradlew assembleDebug
   ```
   _(En Windows PowerShell: `.\gradlew.bat assembleDebug`)_

El APK generado quedará en:
`android/app/build/outputs/apk/debug/app-debug.apk`
