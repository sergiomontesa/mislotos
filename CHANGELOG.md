## [unreleased]

### 🚀 Features

- _(premios)_ Implementar esquema v2, persistencia local y corregir clasificación PT
- _(premios)_ Añadir escáner rápido, simplificar filtros y ocultar controles si finalizó
- _(env)_ Actualizar fuente de premios a JSON y marcar sorteo como finalizado
- _(env)_ Actualizar configuración de premios y permitir importación manual
- _(premios)_ Sustituir checkbox de pedrea por selector de filtros en premios
- _(config)_ Controlar refresco manual, importación y fuente json por entorno
- _(premios)_ Añadir exportador, importador y borrado de premios en ajustes
- Endpoints de API para datos de lotería (RTVE y SELAE)
- Implementación de la aplicación Vue 3 con Composition API, Pinia y Vue Router

### 🐛 Bug Fixes

- _(loteria)_ Corregir parseo HTML de RTVE y cálculo de pedrea de 1000 euros

### 📚 Documentation

- Actualizar documentación de fuentes, variables y esquema de premios
- Documentación del proyecto y análisis de seguridad/usabilidad

### 🎨 Styling

- Aplicar formato automático con oxfmt

### ⚙️ Miscellaneous Tasks

- Actualizar fichero de bloqueo de dependencias
- Ignorar ficheros generados de Android y Capacitor en .gitignore
- Configuración de VS Code y hooks de Vite
- Script de construcción de APK
- Configuración de Capacitor para Android
- Configuración base del proyecto con Vite+, Vue 3, TypeScript y Tailwind CSS
