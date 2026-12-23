<script setup lang="ts">
import { computed, ref } from "vue";
import { Capacitor } from "@capacitor/core";
import { ArrowLeft, Copy, Download, Moon, Sun, Upload } from "@lucide/vue";
import { useDecimoStore } from "@/stores/decimoStore";
import { useToast } from "@/composables/useToast";

const decimoStore = useDecimoStore();
const toast = useToast();

const inputArchivoRef = ref<HTMLInputElement | null>(null);
const modoImportacion = ref<"combinar" | "reemplazar">("combinar");
const textoJsonImportar = ref("");
const ultimaExportacion = ref<{ nombre: string; ubicacion: string } | null>(null);

const totalDecimos = computed(() => decimoStore.todosLosDecimos.length);
const isDark = computed(() => decimoStore.configuracion.temaOscuro);

const exportarArchivo = async () => {
  if (totalDecimos.value === 0) {
    toast.aviso("Cartera vacía", "No tienes décimos guardados para exportar.");
    return;
  }

  const contenido = decimoStore.exportarDecimosJson();
  const fecha = new Date().toISOString().slice(0, 10);
  const nombreArchivo = `mislotos-decimos-${fecha}.json`;

  // En Android nativo (WebView), las descargas blob: no siempre se guardan en Descargas;
  // intentar compartir con el menú nativo o copiar al portapapeles.
  if (Capacitor.isNativePlatform()) {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        const archivo = new File([contenido], nombreArchivo, { type: "application/json" });
        await navigator.share({
          title: "Copia de seguridad MisLotos",
          files: [archivo],
        });
        ultimaExportacion.value = { nombre: nombreArchivo, ubicacion: "Guardado/compartido desde el menú de Android" };
        toast.exito("Décimos exportados", `${nombreArchivo} compartido correctamente.`);
        return;
      } catch {
        // Si el usuario cancela o el dispositivo no soporta files en share, copiar al portapapeles
      }
    }

    try {
      await navigator.clipboard.writeText(contenido);
      ultimaExportacion.value = { nombre: nombreArchivo, ubicacion: "Portapapeles del dispositivo (Android)" };
      toast.exito("Copiado al portapapeles", "Pega el JSON en tus notas o archivos para guardarlo.");
      return;
    } catch {
      toast.error("No se pudo exportar", "Usa el botón «Copiar JSON».");
      return;
    }
  }

  const blob = new Blob([contenido], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const ubicacion = "Carpeta Descargas (Downloads) de tu navegador/dispositivo";

  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombreArchivo;
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
  URL.revokeObjectURL(url);

  ultimaExportacion.value = { nombre: nombreArchivo, ubicacion };
  toast.exito("Décimos exportados", `${nombreArchivo} guardado en ${ubicacion}.`);
};

const copiarPortapapeles = async () => {
  if (totalDecimos.value === 0) {
    toast.aviso("Cartera vacía", "No tienes décimos guardados para copiar.");
    return;
  }

  try {
    await navigator.clipboard.writeText(decimoStore.exportarDecimosJson());
    toast.exito("Copiado al portapapeles", "Puedes pegar el JSON como copia de seguridad.");
  } catch {
    toast.error("No se pudo copiar", "Usa el botón de descargar archivo JSON.");
  }
};

const procesarImportacion = (contenido: string) => {
  try {
    const { importados, omitidos } = decimoStore.importarDecimosJson(contenido, modoImportacion.value);
    if (importados === 0) {
      toast.aviso("Sin cambios", "No se encontraron décimos válidos en el archivo.");
      return;
    }

    textoJsonImportar.value = "";
    const detalleOmitidos = omitidos > 0 ? ` (${omitidos} omitido(s) por formato inválido)` : "";
    toast.exito("Importación completada", `${importados} décimo(s) importado(s)${detalleOmitidos}.`);
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : "El JSON no es válido.";
    toast.error("Error al importar", mensaje);
  }
};

const abrirSelectorArchivo = () => {
  inputArchivoRef.value?.click();
};

const alSeleccionarArchivo = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const archivo = input.files?.[0];
  if (!archivo) return;

  try {
    const contenido = await archivo.text();
    procesarImportacion(contenido);
  } finally {
    input.value = "";
  }
};

const importarDesdeTexto = () => {
  if (!textoJsonImportar.value.trim()) {
    toast.aviso("Texto vacío", "Pega primero el JSON de tus décimos.");
    return;
  }
  procesarImportacion(textoJsonImportar.value);
};
</script>

<template>
  <div class="space-y-4">
    <!-- Cabecera -->
    <div class="flex items-center justify-between">
      <router-link to="/"
        class="inline-flex items-center gap-1.5 text-xs font-semibold text-(--text-muted) hover:text-(--text-main)">
        <ArrowLeft class="w-4 h-4" />
        Volver
      </router-link>
      <h1 class="text-base font-bold">Ajustes</h1>
      <span class="w-12" />
    </div>

    <!-- Exportar décimos -->
    <section class="rounded-2xl border border-(--border-soft) bg-(--bg-surface) p-4 space-y-3">
      <div>
        <h2 class="text-sm font-bold">Exportar décimos</h2>
        <p class="text-xs text-(--text-muted) mt-0.5">
          Descarga una copia de seguridad en JSON con tus {{ totalDecimos }} décimo(s) actuales.
        </p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button type="button" @click="exportarArchivo"
          class="w-full rounded-xl bg-red-700 hover:bg-red-800 text-white font-semibold text-xs py-2.5 px-3 flex items-center justify-center gap-2 transition-colors cursor-pointer">
          <Download class="w-4 h-4" />
          Exportar archivo JSON
        </button>

        <button type="button" @click="copiarPortapapeles"
          class="w-full rounded-xl border border-(--border-soft) bg-(--bg-muted) hover:opacity-90 text-(--text-main) font-semibold text-xs py-2.5 px-3 flex items-center justify-center gap-2 transition-opacity cursor-pointer">
          <Copy class="w-4 h-4" />
          Copiar JSON
        </button>
      </div>

      <div v-if="ultimaExportacion"
        class="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2 text-xs space-y-0.5">
        <p class="font-semibold text-emerald-800 dark:text-emerald-300">
          Archivo: <span class="font-mono">{{ ultimaExportacion.nombre }}</span>
        </p>
        <p class="text-[11px] text-emerald-700 dark:text-emerald-400">Ubicación: {{ ultimaExportacion.ubicacion }}</p>
      </div>
    </section>

    <!-- Importar décimos -->
    <section class="rounded-2xl border border-(--border-soft) bg-(--bg-surface) p-4 space-y-3">
      <div>
        <h2 class="text-sm font-bold">Importar décimos</h2>
        <p class="text-xs text-(--text-muted) mt-0.5">Carga un archivo JSON exportado previamente o pega su contenido.
        </p>
      </div>

      <div class="grid grid-cols-2 gap-2">
        <button type="button" @click="modoImportacion = 'combinar'"
          class="rounded-xl border py-2 px-3 text-xs font-semibold transition-colors cursor-pointer" :class="modoImportacion === 'combinar'
              ? 'bg-red-700 text-white border-red-800'
              : 'bg-(--bg-app) text-(--text-main) border-(--border-soft)'
            ">
          Añadir a los actuales
        </button>
        <button type="button" @click="modoImportacion = 'reemplazar'"
          class="rounded-xl border py-2 px-3 text-xs font-semibold transition-colors cursor-pointer" :class="modoImportacion === 'reemplazar'
              ? 'bg-red-700 text-white border-red-800'
              : 'bg-(--bg-app) text-(--text-main) border-(--border-soft)'
            ">
          Reemplazar cartera
        </button>
      </div>

      <input ref="inputArchivoRef" type="file" accept=".json,application/json" class="hidden"
        @change="alSeleccionarArchivo" />

      <button type="button" @click="abrirSelectorArchivo"
        class="w-full rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs py-2.5 px-3 flex items-center justify-center gap-2 transition-colors cursor-pointer">
        <Upload class="w-4 h-4" />
        Seleccionar archivo JSON
      </button>

      <div class="space-y-2 pt-1 border-t border-(--border-soft)">
        <label for="json-importar" class="block text-xs font-semibold text-(--text-muted)"> O pega aquí el JSON </label>
        <textarea id="json-importar" v-model="textoJsonImportar" rows="4"
          placeholder='{"decimos": [{"numero": "71250", "apuesta": 20}]}'
          class="w-full rounded-xl border border-(--border-soft) bg-(--bg-app) px-3 py-2 text-xs font-mono text-(--text-main) placeholder:text-(--text-muted) focus:outline-none focus:ring-2 focus:ring-amber-500/60" />
        <button type="button" @click="importarDesdeTexto"
          class="w-full rounded-xl border border-(--border-soft) bg-(--bg-muted) hover:opacity-90 text-(--text-main) font-semibold text-xs py-2 px-3 transition-opacity cursor-pointer">
          Importar desde texto
        </button>
      </div>
    </section>

    <!-- Apariencia -->
    <section
      class="rounded-2xl border border-(--border-soft) bg-(--bg-surface) p-4 flex items-center justify-between gap-3">
      <div>
        <h2 class="text-sm font-bold">Tema de la aplicación</h2>
        <p class="text-xs text-(--text-muted)">
          {{ isDark ? "Modo oscuro activado" : "Modo claro activado" }}
        </p>
      </div>

      <button type="button" @click="decimoStore.actualizarConfiguracion({ temaOscuro: !isDark })"
        class="px-3 py-2 rounded-xl border border-(--border-soft) bg-(--bg-muted) text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
        <Sun v-if="isDark" class="w-4 h-4 text-amber-400" />
        <Moon v-else class="w-4 h-4 text-stone-700" />
        <span>{{ isDark ? "Claro" : "Oscuro" }}</span>
      </button>
    </section>
  </div>
</template>
