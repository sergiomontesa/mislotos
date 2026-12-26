## [unreleased]

### 🚀 Features

- *(ui)* Mostrar la versión de package.json en la cabecera
- *(premios)* Implementar esquema v2, persistencia local y corregir clasificación PT
- *(premios)* Añadir escáner rápido, simplificar filtros y ocultar controles si finalizó
- *(env)* Actualizar fuente de premios a JSON y marcar sorteo como finalizado
- *(env)* Actualizar configuración de premios y permitir importación manual
- *(premios)* Sustituir checkbox de pedrea por selector de filtros en premios
- *(config)* Controlar refresco manual, importación y fuente json por entorno
- *(premios)* Añadir exportador, importador y borrado de premios en ajustes
- Endpoints de API para datos de lotería (RTVE y SELAE)
- Implementación de la aplicación Vue 3 con Composition API, Pinia y Vue Router

### 🐛 Bug Fixes

- *(loteria)* Corregir parseo HTML de RTVE y cálculo de pedrea de 1000 euros

### 📚 Documentation

- Añadir licencia MIT, guía de contribución y changelog
- Actualizar documentación de fuentes, variables y esquema de premios
- Documentación del proyecto y análisis de seguridad/usabilidad

### 🎨 Styling

- Aplicar formato automático con oxfmt

### ⚙️ Miscellaneous Tasks

- Actualizar versión del proyecto a 0.0.2 y lockfile
- Actualizar fichero de bloqueo de dependencias
- Ignorar ficheros generados de Android y Capacitor en .gitignore
- Configuración de VS Code y hooks de Vite
- Script de construcción de APK
- Configuración de Capacitor para Android
- Configuración base del proyecto con Vite+, Vue 3, TypeScript y Tailwind CSS
