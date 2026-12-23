<script setup lang="ts">
import { ChevronLeft, ChevronRight } from "@lucide/vue";

defineProps<{
  paginaActual: number;
  totalPaginas: number;
}>();

const emit = defineEmits<{
  cambiar: [pagina: number];
}>();
</script>

<template>
  <nav v-if="totalPaginas > 1" aria-label="Paginación de premios" class="flex items-center justify-between gap-2 py-1">
    <button
      type="button"
      @click="emit('cambiar', paginaActual - 1)"
      :disabled="paginaActual <= 1"
      class="inline-flex items-center gap-1 rounded-xl border border-(--border-soft) bg-(--bg-surface) px-3 py-2 text-xs font-semibold text-(--text-main) hover:bg-(--bg-muted) transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
    >
      <ChevronLeft class="w-4 h-4" />
      <span>Anterior</span>
    </button>

    <span class="text-xs font-medium text-(--text-muted)">
      Página <strong class="text-(--text-main)">{{ paginaActual }}</strong> de
      <strong class="text-(--text-main)">{{ totalPaginas }}</strong>
    </span>

    <button
      type="button"
      @click="emit('cambiar', paginaActual + 1)"
      :disabled="paginaActual >= totalPaginas"
      class="inline-flex items-center gap-1 rounded-xl border border-(--border-soft) bg-(--bg-surface) px-3 py-2 text-xs font-semibold text-(--text-main) hover:bg-(--bg-muted) transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
    >
      <span>Siguiente</span>
      <ChevronRight class="w-4 h-4" />
    </button>
  </nav>
</template>
