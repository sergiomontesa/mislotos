<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "@lucide/vue";
import { useToast, type TipoToast } from "@/composables/useToast";

const { toasts, ultimoAnuncio, cerrarToast, pausarToast, reanudarToast } = useToast();
const contenedorRef = ref<HTMLElement | null>(null);
const soportaPopover = typeof HTMLElement !== "undefined" && Object.hasOwn(HTMLElement.prototype, "popover");

const sincronizarPopover = (hayToasts: boolean) => {
  const el = contenedorRef.value;
  if (!el || !soportaPopover) return;

  try {
    const abierto = el.matches(":popover-open");
    if (hayToasts && !abierto) {
      el.showPopover();
    } else if (!hayToasts && abierto) {
      el.hidePopover();
    }
  } catch {
    // Ignorar si el elemento aún no está conectado al DOM
  }
};

watch(
  () => toasts.value.length > 0,
  (hayToasts) => {
    sincronizarPopover(hayToasts);
  },
  { flush: "post" },
);

onMounted(() => {
  if (contenedorRef.value && soportaPopover) {
    contenedorRef.value.setAttribute("popover", "manual");
    sincronizarPopover(toasts.value.length > 0);
  }
});

const iconoPorTipo: Record<TipoToast, typeof Info> = {
  exito: CheckCircle2,
  error: XCircle,
  aviso: AlertTriangle,
  info: Info,
};

const estilosPorTipo: Record<TipoToast, string> = {
  exito: "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/95 dark:text-emerald-100",
  error: "border-red-300 bg-red-50 text-red-950 dark:border-red-800 dark:bg-red-950/95 dark:text-red-100",
  aviso: "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/95 dark:text-amber-100",
  info: "border-(--border-soft) bg-(--bg-surface) text-(--text-main)",
};

const colorIconoPorTipo: Record<TipoToast, string> = {
  exito: "text-emerald-600 dark:text-emerald-400",
  error: "text-red-600 dark:text-red-400",
  aviso: "text-amber-600 dark:text-amber-400",
  info: "text-sky-600 dark:text-sky-400",
};
</script>

<template>
  <!-- Región live oculta para lectores de pantalla -->
  <div aria-live="polite" class="sr-only">
    {{ ultimoAnuncio }}
  </div>

  <div
    ref="contenedorRef"
    role="region"
    aria-label="Notificaciones"
    class="toast-layer fixed top-15 inset-x-0 z-50 mx-auto w-full max-w-lg px-4 pointer-events-none flex flex-col gap-2"
  >
    <TransitionGroup
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0 -translate-y-2 scale-95"
      enter-to-class="opacity-100 translate-y-0 scale-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100 translate-y-0 scale-100"
      leave-to-class="opacity-0 -translate-y-2 scale-95"
    >
      <div
        v-for="toast in toasts"
        :key="toast.id"
        role="status"
        @mouseenter="pausarToast(toast.id)"
        @mouseleave="reanudarToast(toast.id)"
        @focusin="pausarToast(toast.id)"
        @focusout="reanudarToast(toast.id)"
        class="pointer-events-auto rounded-2xl border shadow-lg backdrop-blur-md px-3.5 py-3 flex items-start gap-2.5"
        :class="estilosPorTipo[toast.tipo]"
      >
        <component :is="iconoPorTipo[toast.tipo]" class="w-4.5 h-4.5 shrink-0 mt-0.5" :class="colorIconoPorTipo[toast.tipo]" />

        <div class="min-w-0 flex-1">
          <p class="text-xs font-bold leading-snug">{{ toast.titulo }}</p>
          <p v-if="toast.mensaje" class="text-xs opacity-85 mt-0.5 leading-snug">
            {{ toast.mensaje }}
          </p>
        </div>

        <button
          type="button"
          @click="cerrarToast(toast.id)"
          aria-label="Cerrar aviso"
          title="Cerrar aviso"
          class="p-1 rounded-lg opacity-70 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 transition-opacity cursor-pointer shrink-0"
        >
          <X class="w-4 h-4" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>
