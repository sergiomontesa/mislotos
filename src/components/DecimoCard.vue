<script setup lang="ts">
import { Gift, Pencil, Trash2, Trophy, BadgeCheck, Target, Repeat, RefreshCcw, RotateCcw } from "@lucide/vue";
import type { Decimo, TipoPremio, PremioReferencia } from "@/types/decimo";
import { formatearImporte } from "@/utils/moneda";

defineProps<{
  decimo: Decimo;
}>();

const emit = defineEmits<{
  seleccionar: [decimo: Decimo];
  editar: [id: string];
  eliminar: [id: string];
}>();

/**
 * Devuelve el icono, color y label para cada tipo de premio
 */
function getTipoPremioInfo(tipo: TipoPremio | null): { icon: any; color: string; label: string; bgColor: string } {
  switch (tipo) {
    case "principal":
      return {
        icon: Trophy,
        color: "text-amber-600 dark:text-amber-400",
        label: "Principal",
        bgColor: "bg-amber-100 dark:bg-amber-900/40",
      };
    case "aproximacion":
      return { icon: Target, color: "text-blue-600 dark:text-blue-400", label: "Aprox.", bgColor: "bg-blue-100 dark:bg-blue-900/40" };
    case "terminacion":
      return {
        icon: BadgeCheck,
        color: "text-purple-600 dark:text-purple-400",
        label: "Termin.",
        bgColor: "bg-purple-100 dark:bg-purple-900/40",
      };
    case "centena":
      return {
        icon: Repeat,
        color: "text-indigo-600 dark:text-indigo-400",
        label: "Centena",
        bgColor: "bg-indigo-100 dark:bg-indigo-900/40",
      };
    case "pedrea":
      return { icon: RotateCcw, color: "text-gray-600 dark:text-gray-400", label: "Pedrea", bgColor: "bg-gray-100 dark:bg-gray-900/40" };
    case "reintegro":
      return {
        icon: RefreshCcw,
        color: "text-green-600 dark:text-green-400",
        label: "Reint.",
        bgColor: "bg-green-100 dark:bg-green-900/40",
      };
    default:
      return { icon: Trophy, color: "text-amber-600 dark:text-amber-400", label: "Premio", bgColor: "bg-amber-100 dark:bg-amber-900/40" };
  }
}

/**
 * Devuelve el label legible de la referencia del premio
 */
function getReferenciaLabel(ref: PremioReferencia | null): string {
  switch (ref) {
    case "1er_premio":
      return "Gordo";
    case "2do_premio":
      return "2º";
    case "3er_premio":
      return "3º";
    case "4to_premio_1":
      return "4º(1)";
    case "4to_premio_2":
      return "4º(2)";
    default:
      return "";
  }
}
</script>

<template>
  <article
    class="rounded-xl border transition-all duration-200 px-3.5 py-3 flex items-center justify-between gap-3"
    :class="
      decimo.ganador
        ? 'bg-emerald-50/70 border-emerald-300 dark:bg-emerald-950/30 dark:border-emerald-800'
        : 'bg-(--bg-surface) border-(--border-soft) hover:border-amber-400/60'
    "
  >
    <!-- Número de décimo estilo boleto (abre diálogo de detalle) -->
    <button type="button" @click="emit('seleccionar', decimo)" class="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer">
      <div
        class="shrink-0 rounded-lg px-2.5 py-1.5 border text-center"
        :class="
          decimo.ganador ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-(--bg-muted) text-(--text-main) border-(--border-soft)'
        "
      >
        <span class="numero-decimo text-base font-bold leading-none block">
          {{ decimo.numero }}
        </span>
      </div>

      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-sm font-semibold text-(--text-main)"> {{ formatearImporte(decimo.apuesta) }} € </span>
          <span v-if="(decimo.recargo ?? 0) > 0 && !decimo.regalado" class="text-[11px] font-medium text-(--text-muted)">
            (+{{ formatearImporte(decimo.recargo ?? 0) }} € recargo)
          </span>
          <span
            v-if="decimo.regalado"
            class="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 px-2 py-0.5 text-[11px] font-semibold"
          >
            <Gift class="w-3 h-3" />
            Regalado
          </span>
          <span
            v-if="decimo.ganador"
            class="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[11px] font-semibold"
          >
            <Trophy class="w-3 h-3" />
            {{ decimo.premio !== undefined ? `Premio ${formatearImporte(decimo.premio)} €` : "Premiado" }}
          </span>
          <!-- Badge de tipo de premio (si no es principal) -->
          <span
            v-if="decimo.ganador && decimo.tipoPremio && decimo.tipoPremio !== 'principal'"
            class="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-semibold"
            :class="getTipoPremioInfo(decimo.tipoPremio).bgColor + ' ' + getTipoPremioInfo(decimo.tipoPremio).color"
          >
            <component :is="getTipoPremioInfo(decimo.tipoPremio).icon" class="w-2.5 h-2.5" />
            {{ getTipoPremioInfo(decimo.tipoPremio).label }}
            <span v-if="decimo.premioReferencia" class="text-[8px] opacity-80">({{ getReferenciaLabel(decimo.premioReferencia) }})</span>
          </span>
        </div>
        <p class="text-xs text-(--text-muted) truncate mt-0.5">
          {{ decimo.descripcion || "Sin descripción" }}
        </p>
      </div>
    </button>

    <!-- Acciones rápidas -->
    <div class="flex items-center gap-1 shrink-0">
      <button
        type="button"
        @click="emit('editar', decimo.id)"
        title="Editar décimo"
        aria-label="Editar décimo"
        class="p-2 rounded-lg text-(--text-muted) hover:text-amber-600 hover:bg-(--bg-muted) transition-colors cursor-pointer"
      >
        <Pencil class="w-4 h-4" />
      </button>

      <button
        type="button"
        @click="emit('eliminar', decimo.id)"
        title="Eliminar décimo"
        aria-label="Eliminar décimo"
        class="p-2 rounded-lg text-(--text-muted) hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
      >
        <Trash2 class="w-4 h-4" />
      </button>
    </div>
  </article>
</template>
