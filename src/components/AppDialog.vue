<script setup lang="ts">
import { onMounted, ref, useId, watch } from "vue";
import { X } from "@lucide/vue";

const props = withDefaults(
  defineProps<{
    abierto: boolean;
    titulo: string;
    subtitulo?: string;
    cerrarAlPulsarFuera?: boolean;
  }>(),
  {
    cerrarAlPulsarFuera: true,
  },
);

const emit = defineEmits<{
  "update:abierto": [valor: boolean];
  cerrado: [];
}>();

const dialogRef = ref<HTMLDialogElement | null>(null);
const tituloId = useId();
let pulsadoFuera = false;

const abrir = () => {
  const dialog = dialogRef.value;
  if (dialog && !dialog.open) {
    dialog.showModal();
  }
};

const cerrar = () => {
  const dialog = dialogRef.value;
  if (dialog && dialog.open) {
    dialog.close();
  }
};

const alCerrarNativo = () => {
  const dialog = dialogRef.value;
  if (dialog) {
    dialog.returnValue = "";
  }
  emit("update:abierto", false);
  emit("cerrado");
};

const estaFuera = (event: PointerEvent, dialog: HTMLDialogElement): boolean => {
  const rect = dialog.getBoundingClientRect();
  return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
};

// Fallback para navegadores sin soporte nativo de `closedby="any"`
const alPointerDown = (event: PointerEvent) => {
  if (!props.cerrarAlPulsarFuera || "closedBy" in HTMLDialogElement.prototype) return;
  const dialog = dialogRef.value;
  pulsadoFuera = Boolean(dialog && event.target === dialog && estaFuera(event, dialog));
};

const alPointerUp = (event: PointerEvent) => {
  if (!props.cerrarAlPulsarFuera || "closedBy" in HTMLDialogElement.prototype) return;
  const dialog = dialogRef.value;
  if (pulsadoFuera && dialog && event.target === dialog && estaFuera(event, dialog)) {
    cerrar();
  }
  pulsadoFuera = false;
};

watch(
  () => props.abierto,
  (nuevo) => {
    if (nuevo) abrir();
    else cerrar();
  },
);

onMounted(() => {
  if (props.abierto) abrir();
});
</script>

<template>
  <dialog
    ref="dialogRef"
    :aria-labelledby="tituloId"
    :closedby="cerrarAlPulsarFuera ? 'any' : 'closerequest'"
    @close="alCerrarNativo"
    @pointerdown="alPointerDown"
    @pointerup="alPointerUp"
    class="app-dialog m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-(--border-soft) bg-(--bg-surface) text-(--text-main) p-0 shadow-2xl"
  >
    <div class="p-4 sm:p-5 space-y-4">
      <!-- Cabecera del diálogo con botón cerrar -->
      <div class="flex items-start justify-between gap-3">
        <div>
          <h1 :id="tituloId" class="text-base font-bold leading-snug">
            {{ titulo }}
          </h1>
          <p v-if="subtitulo" class="text-xs text-(--text-muted) mt-0.5">
            {{ subtitulo }}
          </p>
        </div>

        <button
          type="button"
          @click="cerrar"
          aria-label="Cerrar ventana"
          title="Cerrar"
          class="p-1.5 rounded-lg text-(--text-muted) hover:text-(--text-main) hover:bg-(--bg-muted) transition-colors cursor-pointer shrink-0"
        >
          <X class="w-4.5 h-4.5" />
        </button>
      </div>

      <!-- Contenido -->
      <div class="text-sm">
        <slot />
      </div>

      <!-- Pie opcional -->
      <div v-if="$slots.footer" class="pt-2 border-t border-(--border-soft) flex items-center justify-end gap-2">
        <slot name="footer" :cerrar="cerrar" />
      </div>
    </div>
  </dialog>
</template>
