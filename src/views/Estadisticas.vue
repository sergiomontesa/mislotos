<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { Award, BarChart3, List, RefreshCw, Trash2, TrendingUp, Trophy, Wallet } from "@lucide/vue";
import { useDecimoStore } from "@/stores/decimoStore";
import { useComprobadorPremios } from "@/composables/useComprobadorPremios";
import { useToast } from "@/composables/useToast";
import AppDialog from "@/components/AppDialog.vue";
import { calcularPremioTrasImpuestos, formatearImporte, MINIMO_EXENTO_IMPUESTOS } from "@/utils/moneda";

const decimoStore = useDecimoStore();
const { comprobando, yaInicializado, sorteoFinalizado, premiosLista, comprobarAhora } = useComprobadorPremios();
const toast = useToast();
const dialogLimpiarAbierto = ref(false);

const resumen = computed(() => decimoStore.resumenGastos);
const estadisticas = computed(() => decimoStore.estadisticas);
const numerosPropios = computed(() => new Set(decimoStore.todosLosDecimos.map((d) => d.numero)));

// Premios principales: desde el 5.º premio (60.000 €/billete) hasta El Gordo (4.000.000 €/billete)
const premiosPrincipales = computed(() =>
  [...premiosLista.value]
    .filter((p) => p.importeBillete >= 60000)
    .sort((a, b) => {
      if (a.importeBillete !== b.importeBillete) {
        return b.importeBillete - a.importeBillete;
      }
      return a.numero.localeCompare(b.numero);
    }),
);

onMounted(() => {
  const esAutomatico = (decimoStore.configuracion.intervaloComprobacionMinutos ?? 0) > 0;
  if (esAutomatico && !yaInicializado.value && premiosLista.value.length === 0 && !comprobando.value) {
    void comprobarAhora(false);
  }
});

const promedioApuesta = computed(() =>
  resumen.value.cantidadDecimos > 0
    ? formatearImporte(resumen.value.totalInvertido / resumen.value.cantidadDecimos, true)
    : formatearImporte(0, true),
);

const limpiarTodo = () => {
  decimoStore.limpiarTodos();
  dialogLimpiarAbierto.value = false;
  toast.info("Historial limpiado", "Se han eliminado todos los décimos.");
};
</script>

<template>
  <div class="space-y-4">
    <h1 class="text-base font-bold">Resumen y Estadísticas</h1>

    <!-- KPIs compactos 2x2 -->
    <section class="grid grid-cols-2 gap-2.5">
      <div class="rounded-xl border border-(--border-soft) bg-(--bg-surface) p-3.5">
        <div class="flex items-center justify-between text-(--text-muted) mb-1">
          <span class="text-xs font-medium">Décimos</span>
          <List class="w-4 h-4 text-amber-600" />
        </div>
        <p class="text-xl font-bold">{{ resumen.cantidadDecimos }}</p>
      </div>

      <div class="rounded-xl border border-(--border-soft) bg-(--bg-surface) p-3.5">
        <div class="flex items-center justify-between text-(--text-muted) mb-1">
          <span class="text-xs font-medium">Invertido</span>
          <Wallet class="w-4 h-4 text-red-600" />
        </div>
        <p class="text-xl font-bold">{{ formatearImporte(resumen.totalInvertido) }} €</p>
      </div>

      <div class="rounded-xl border border-(--border-soft) bg-(--bg-surface) p-3.5">
        <div class="flex items-center justify-between text-(--text-muted) mb-1">
          <span class="text-xs font-medium">Ganado</span>
          <Trophy class="w-4 h-4 text-emerald-600" />
        </div>
        <p class="text-xl font-bold text-emerald-600 dark:text-emerald-400">{{ formatearImporte(resumen.totalGanado) }} €</p>
      </div>

      <div class="rounded-xl border border-(--border-soft) bg-(--bg-surface) p-3.5">
        <div class="flex items-center justify-between text-(--text-muted) mb-1">
          <span class="text-xs font-medium">Balance</span>
          <TrendingUp class="w-4 h-4 text-amber-600" />
        </div>
        <p
          class="text-xl font-bold"
          :class="resumen.balance >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'"
        >
          {{ resumen.balance >= 0 ? "+" : "" }}{{ formatearImporte(resumen.balance) }} €
        </p>
      </div>
    </section>

    <!-- Distribución -->
    <section class="rounded-2xl border border-(--border-soft) bg-(--bg-surface) p-4 space-y-3">
      <h2 class="text-sm font-bold flex items-center gap-2">
        <BarChart3 class="w-4 h-4 text-amber-600" />
        Distribución de resultados
      </h2>

      <div class="space-y-2.5">
        <div>
          <div class="flex justify-between text-xs mb-1">
            <span class="font-medium">Premiados ({{ estadisticas.totalGanados }})</span>
            <span class="text-(--text-muted)">{{ resumen.porcentajeGanados }}%</span>
          </div>
          <div class="w-full h-2.5 rounded-full bg-(--bg-muted) overflow-hidden">
            <div
              class="h-full rounded-full bg-emerald-600 transition-all duration-500"
              :style="{ width: `${resumen.porcentajeGanados}%` }"
            />
          </div>
        </div>

        <div>
          <div class="flex justify-between text-xs mb-1">
            <span class="font-medium"> Sin premio / Pendientes ({{ estadisticas.totalPerdidos }}) </span>
            <span class="text-(--text-muted)">{{ resumen.porcentajePerdidos }}%</span>
          </div>
          <div class="w-full h-2.5 rounded-full bg-(--bg-muted) overflow-hidden">
            <div class="h-full rounded-full bg-red-600 transition-all duration-500" :style="{ width: `${resumen.porcentajePerdidos}%` }" />
          </div>
        </div>
      </div>

      <div class="pt-2 border-t border-(--border-soft) flex items-center justify-between text-xs">
        <span class="text-(--text-muted)">Apuesta media por décimo</span>
        <span class="font-bold">{{ promedioApuesta }} €</span>
      </div>
    </section>

    <!-- Premios principales publicados -->
    <section class="rounded-2xl border border-(--border-soft) bg-(--bg-surface) p-4 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-bold flex items-center gap-2">
          <Award class="w-4 h-4 text-amber-600" />
          Premios principales ({{ premiosPrincipales.length }})
        </h2>

        <button
          type="button"
          @click="comprobarAhora(true)"
          :disabled="comprobando || sorteoFinalizado"
          :title="sorteoFinalizado ? 'El sorteo ya ha finalizado' : 'Actualizar premios principales'"
          aria-label="Actualizar premios principales"
          class="inline-flex items-center gap-1 rounded-lg border border-(--border-soft) bg-(--bg-app) px-2.5 py-1 text-[11px] font-semibold text-(--text-main) hover:bg-(--bg-muted) transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <RefreshCw class="w-3 h-3" :class="{ 'animate-spin': comprobando }" />
          <span>{{ comprobando ? "Actualizando..." : sorteoFinalizado ? "Finalizado" : "Actualizar" }}</span>
        </button>
      </div>

      <div v-if="premiosPrincipales.length > 0" class="space-y-2">
        <div
          v-for="premio in premiosPrincipales"
          :key="premio.numero"
          class="rounded-xl border px-3 py-2 flex items-center justify-between gap-3"
          :class="
            numerosPropios.has(premio.numero)
              ? 'bg-emerald-50/70 border-emerald-300 dark:bg-emerald-950/30 dark:border-emerald-800'
              : 'bg-(--bg-app) border-(--border-soft)'
          "
        >
          <div class="flex items-center gap-2.5 min-w-0">
            <span
              class="numero-decimo rounded-lg px-2 py-1 text-sm font-bold border"
              :class="
                numerosPropios.has(premio.numero)
                  ? 'bg-emerald-600 text-white border-emerald-700'
                  : 'bg-(--bg-muted) text-(--text-main) border-(--border-soft)'
              "
            >
              {{ premio.numero }}
            </span>
            <div class="min-w-0">
              <p class="text-xs font-bold text-(--text-main) truncate">{{ premio.categoria }}</p>
              <p class="text-[11px] text-(--text-muted)">{{ formatearImporte(premio.importeBillete) }} € / billete</p>
            </div>
          </div>

          <div class="text-right shrink-0">
            <span class="text-xs font-bold text-emerald-700 dark:text-emerald-400 block">
              {{ formatearImporte(premio.importeDecimo) }} € / décimo
            </span>
            <span class="text-[11px] text-(--text-muted) block">
              Tras impuestos:
              <strong class="text-(--text-main)">{{ formatearImporte(calcularPremioTrasImpuestos(premio.importeDecimo)) }} €</strong>
              <span v-if="premio.importeDecimo <= MINIMO_EXENTO_IMPUESTOS"> (exento)</span>
            </span>
            <span v-if="numerosPropios.has(premio.numero)" class="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
              ¡Lo tienes!
            </span>
          </div>
        </div>
      </div>

      <p v-else class="text-xs text-(--text-muted) py-2 text-center">
        Aún no se han publicado premios principales en la fuente seleccionada.
      </p>
    </section>

    <!-- Limpiar historial con diálogo modal moderno -->
    <section v-if="resumen.cantidadDecimos > 0" class="pt-1">
      <button
        type="button"
        @click="dialogLimpiarAbierto = true"
        class="w-full rounded-xl border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 font-semibold text-xs py-2.5 flex items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        <Trash2 class="w-4 h-4" />
        Limpiar todo el historial
      </button>
    </section>

    <AppDialog
      v-model:abierto="dialogLimpiarAbierto"
      titulo="¿Limpiar todo el historial?"
      subtitulo="Se borrarán todos los décimos y estadísticas guardadas."
    >
      <p class="text-xs text-(--text-muted)">
        Esta acción eliminará los {{ resumen.cantidadDecimos }} décimos registrados en este dispositivo.
      </p>

      <template #footer="{ cerrar }">
        <button
          type="button"
          @click="cerrar"
          autofocus
          class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-(--bg-muted) border border-(--border-soft) cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="button"
          @click="limpiarTodo"
          class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-red-700 hover:bg-red-800 text-white cursor-pointer"
        >
          Sí, borrar todo
        </button>
      </template>
    </AppDialog>
  </div>
</template>
