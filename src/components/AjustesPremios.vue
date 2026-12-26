<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef } from "vue";
import { Copy, Download, Trash2, Upload } from "@lucide/vue";
import AppDialog from "@/components/AppDialog.vue";
import { useComprobadorPremios } from "@/composables/useComprobadorPremios";
import { useToast } from "@/composables/useToast";
import { copiarTextoAlPortapapeles, exportarArchivoJson } from "@/utils/jsonExport";

const { premiosLista, importarPremiosHabilitado, exportarPremiosJson, importarPremiosJson, limpiarListaPremios } = useComprobadorPremios();
const toast = useToast();

const inputArchivoRef = useTemplateRef<HTMLInputElement>("inputArchivoPremios");
const modoImportacion = shallowRef<"combinar" | "reemplazar">("combinar");
const textoJsonImportar = shallowRef("");
const dialogoBorrarAbierto = shallowRef(false);
const ultimaExportacion = ref<{ nombre: string; ubicacion: string } | null>(null);

const totalPremios = computed(() => premiosLista.value.length);

const exportarArchivo = async () => {
  if (totalPremios.value === 0) {
    toast.aviso("Sin premios", "No hay premios cargados para exportar.");
    return;
  }

  const contenido = exportarPremiosJson();
  const fecha = new Date().toISOString().slice(0, 10);
  const nombreArchivo = `mislotos-premios-${fecha}.json`;

  try {
    const resultado = await exportarArchivoJson({
      contenido,
      nombreArchivo,
      tituloCompartir: "Copia de seguridad de premios MisLotos",
    });

    ultimaExportacion.value = { nombre: resultado.nombre, ubicacion: resultado.ubicacion };

    if (resultado.metodo === "portapapeles") {
      toast.exito("Copiado al portapapeles", "Pega el JSON en tus notas o archivos para guardarlo.");
    } else if (resultado.metodo === "compartido") {
      toast.exito("Premios exportados", `${resultado.nombre} compartido correctamente.`);
    } else {
      toast.exito("Premios exportados", `${resultado.nombre} guardado en ${resultado.ubicacion}.`);
    }
  } catch {
    toast.error("No se pudo exportar", "Usa el botón «Copiar JSON».");
  }
};

const copiarPortapapeles = async () => {
  if (totalPremios.value === 0) {
    toast.aviso("Sin premios", "No hay premios cargados para copiar.");
    return;
  }

  try {
    await copiarTextoAlPortapapeles(exportarPremiosJson());
    toast.exito("Copiado al portapapeles", "Puedes pegar el JSON como copia de seguridad.");
  } catch {
    toast.error("No se pudo copiar", "Usa el botón de descargar archivo JSON.");
  }
};

const confirmarBorrado = () => {
  limpiarListaPremios();
  ultimaExportacion.value = null;
  dialogoBorrarAbierto.value = false;
  toast.info("Premios borrados", "Se han eliminado los premios cargados en la aplicación.");
};

const procesarImportacion = (contenido: string) => {
  try {
    const { importados, omitidos, decimosPremiados } = importarPremiosJson(contenido, modoImportacion.value);
    if (importados === 0) {
      toast.aviso("Sin cambios", "No se encontraron premios válidos en el archivo.");
      return;
    }

    textoJsonImportar.value = "";
    const detalleOmitidos = omitidos > 0 ? ` (${omitidos} entrada(s) omitida(s))` : "";
    const detalleDecimos = decimosPremiados > 0 ? ` · ${decimosPremiados} décimo(s) premiado(s)` : "";
    toast.exito("Premios importados", `${importados} premio(s) importado(s)${detalleOmitidos}${detalleDecimos}.`);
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
    toast.aviso("Texto vacío", "Pega primero el JSON de premios.");
    return;
  }
  procesarImportacion(textoJsonImportar.value);
};
</script>

<template>
  <div class="space-y-4">
    <!-- Exportar y borrar premios -->
    <section class="rounded-2xl border border-(--border-soft) bg-(--bg-surface) p-4 space-y-3">
      <div class="flex items-start justify-between gap-2">
        <div>
          <h2 class="text-sm font-bold">Exportar premios</h2>
          <p class="text-xs text-(--text-muted) mt-0.5">
            Descarga una copia de seguridad en JSON con los {{ totalPremios }} premio(s) cargados actualmente.
          </p>
        </div>

        <button
          type="button"
          @click="dialogoBorrarAbierto = true"
          :disabled="totalPremios === 0"
          title="Borrar premios cargados"
          aria-label="Borrar premios cargados"
          class="p-2 rounded-xl border border-(--border-soft) bg-(--bg-app) text-(--text-muted) hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
        >
          <Trash2 class="w-4 h-4" />
        </button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          @click="exportarArchivo"
          class="w-full rounded-xl bg-red-700 hover:bg-red-800 text-white font-semibold text-xs py-2.5 px-3 flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Download class="w-4 h-4" />
          Exportar archivo JSON
        </button>

        <button
          type="button"
          @click="copiarPortapapeles"
          class="w-full rounded-xl border border-(--border-soft) bg-(--bg-muted) hover:opacity-90 text-(--text-main) font-semibold text-xs py-2.5 px-3 flex items-center justify-center gap-2 transition-opacity cursor-pointer"
        >
          <Copy class="w-4 h-4" />
          Copiar JSON
        </button>
      </div>

      <div
        v-if="ultimaExportacion"
        class="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2 text-xs space-y-0.5"
      >
        <p class="font-semibold text-emerald-800 dark:text-emerald-300">
          Archivo: <span class="font-mono">{{ ultimaExportacion.nombre }}</span>
        </p>
        <p class="text-[11px] text-emerald-700 dark:text-emerald-400">Ubicación: {{ ultimaExportacion.ubicacion }}</p>
      </div>
    </section>

    <!-- Importar premios -->
    <section v-if="importarPremiosHabilitado" class="rounded-2xl border border-(--border-soft) bg-(--bg-surface) p-4 space-y-3">
      <div>
        <h2 class="text-sm font-bold">Importar premios</h2>
        <p class="text-xs text-(--text-muted) mt-0.5">Carga un archivo JSON de premios exportado previamente o pega su contenido.</p>
      </div>

      <div class="grid grid-cols-2 gap-2">
        <button
          type="button"
          @click="modoImportacion = 'combinar'"
          class="rounded-xl border py-2 px-3 text-xs font-semibold transition-colors cursor-pointer"
          :class="
            modoImportacion === 'combinar'
              ? 'bg-red-700 text-white border-red-800'
              : 'bg-(--bg-app) text-(--text-main) border-(--border-soft)'
          "
        >
          Añadir a los actuales
        </button>
        <button
          type="button"
          @click="modoImportacion = 'reemplazar'"
          class="rounded-xl border py-2 px-3 text-xs font-semibold transition-colors cursor-pointer"
          :class="
            modoImportacion === 'reemplazar'
              ? 'bg-red-700 text-white border-red-800'
              : 'bg-(--bg-app) text-(--text-main) border-(--border-soft)'
          "
        >
          Reemplazar premios
        </button>
      </div>

      <input ref="inputArchivoPremios" type="file" accept=".json,application/json" class="hidden" @change="alSeleccionarArchivo" />

      <button
        type="button"
        @click="abrirSelectorArchivo"
        class="w-full rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs py-2.5 px-3 flex items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        <Upload class="w-4 h-4" />
        Seleccionar archivo JSON
      </button>

      <div class="space-y-2 pt-1 border-t border-(--border-soft)">
        <label for="json-importar-premios" class="block text-xs font-semibold text-(--text-muted)"> O pega aquí el JSON </label>
        <textarea
          id="json-importar-premios"
          v-model="textoJsonImportar"
          rows="4"
          placeholder='{"version": 2, "premios": {"11076": {"importeBillete": 4000000, "categoria": "El Gordo (1.er premio)"}}}'
          class="w-full rounded-xl border border-(--border-soft) bg-(--bg-app) px-3 py-2 text-xs font-mono text-(--text-main) placeholder:text-(--text-muted) focus:outline-none focus:ring-2 focus:ring-amber-500/60"
        />
        <button
          type="button"
          @click="importarDesdeTexto"
          class="w-full rounded-xl border border-(--border-soft) bg-(--bg-muted) hover:opacity-90 text-(--text-main) font-semibold text-xs py-2 px-3 transition-opacity cursor-pointer"
        >
          Importar desde texto
        </button>
      </div>
    </section>

    <!-- Diálogo de confirmación para borrar premios -->
    <AppDialog
      v-model:abierto="dialogoBorrarAbierto"
      titulo="Borrar premios cargados"
      subtitulo="Esta acción vaciará la lista de premios actualmente cargados en memoria."
    >
      <div class="space-y-4">
        <p class="text-xs text-(--text-muted)">
          Se eliminarán {{ totalPremios }} premio(s) cargados. Podrás volver a descargarlos o importarlos cuando quieras.
        </p>

        <div class="flex items-center justify-end gap-2">
          <button
            type="button"
            @click="dialogoBorrarAbierto = false"
            class="px-3.5 py-2 rounded-xl border border-(--border-soft) bg-(--bg-muted) text-xs font-semibold text-(--text-main) hover:opacity-90 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            @click="confirmarBorrado"
            class="px-3.5 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-semibold cursor-pointer"
          >
            Borrar premios
          </button>
        </div>
      </div>
    </AppDialog>
  </div>
</template>
