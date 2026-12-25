<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import { useRouter } from "vue-router";
import {
  ArrowDownAZ,
  ArrowUpAZ,
  Camera,
  ChevronDown,
  Filter,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Ticket,
  Trash2,
  BadgeCheck,
  Target,
  Repeat,
  RefreshCcw,
  RotateCcw,
  Trophy,
} from "@lucide/vue";
import { useDecimoStore } from "@/stores/decimoStore";
import { useScanner } from "@/composables/useScanner";
import { useToast } from "@/composables/useToast";
import { useComprobadorPremios } from "@/composables/useComprobadorPremios";
import { formatearImporte } from "@/utils/moneda";
import type { CriterioOrden, Decimo, TipoPremio, PremioReferencia } from "@/types/decimo";
import AppDialog from "@/components/AppDialog.vue";
import DecimoCard from "@/components/DecimoCard.vue";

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
      return { icon: Target, color: "text-blue-600 dark:text-blue-400", label: "Aproximación", bgColor: "bg-blue-100 dark:bg-blue-900/40" };
    case "terminacion":
      return {
        icon: BadgeCheck,
        color: "text-purple-600 dark:text-purple-400",
        label: "Terminación",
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
        label: "Reintegro",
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
      return "del Gordo";
    case "2do_premio":
      return "del 2.º";
    case "3er_premio":
      return "del 3.er";
    case "4to_premio_1":
      return "del 4.º (1)";
    case "4to_premio_2":
      return "del 4.º (2)";
    default:
      return "";
  }
}

const router = useRouter();
const decimoStore = useDecimoStore();
const { estado: estadoScanner, iniciarScanner, procesarResultado } = useScanner();
const toast = useToast();
const { comprobando, ultimaComprobacion, ultimoError, sorteoFinalizado, comprobarAhora, configurarAutoComprobacion } = useComprobadorPremios();

const intervalosComprobacion = [
  { label: "Manual", valor: 0 },
  { label: "Cada 1 min", valor: 1 },
  { label: "Cada 5 min", valor: 5 },
  { label: "Cada 15 min", valor: 15 },
  { label: "Cada 30 min", valor: 30 },
];

const intervaloSeleccionado = computed({
  get: () => decimoStore.configuracion.intervaloComprobacionMinutos ?? 0,
  set: (valor: number) => {
    configurarAutoComprobacion(valor);
    if (valor > 0) {
      toast.info("Comprobación automática", `Se comprobarán los premios cada ${valor} min.`);
    } else {
      toast.info("Comprobación automática", "Desactivada. Usa el botón para comprobar.");
    }
  },
});

const formatearHora = (fecha: Date) => {
  return new Intl.DateTimeFormat("es-ES", {
    timeStyle: "medium",
  }).format(fecha);
};

const busqueda = ref("");
const soloGanadores = ref(false);

const criterioOrden = computed<CriterioOrden>({
  get: () => decimoStore.configuracion.ordenCriterio ?? "reciente",
  set: (valor: CriterioOrden) => {
    decimoStore.actualizarConfiguracion({ ordenCriterio: valor });
  },
});

const ordenAscendente = computed<boolean>({
  get: () => decimoStore.configuracion.ordenAscendente ?? false,
  set: (valor: boolean) => {
    decimoStore.actualizarConfiguracion({ ordenAscendente: valor });
  },
});

const alCambiarCriterio = () => {
  // Ajustar dirección inicial más natural según el criterio elegido y persistir ambos
  const ascendentePorDefecto = criterioOrden.value === "numero" || criterioOrden.value === "terminacion";
  decimoStore.actualizarConfiguracion({
    ordenCriterio: criterioOrden.value,
    ordenAscendente: ascendentePorDefecto,
  });
};

const decimoSeleccionado = ref<Decimo | null>(null);
const dialogDetalleAbierto = ref(false);

const decimoAEliminar = ref<Decimo | null>(null);
const dialogEliminarAbierto = ref(false);

const resumen = computed(() => decimoStore.resumenGastos);

const decimosVisibles = computed(() => {
  const q = busqueda.value.trim().toLowerCase();
  const filtrados = decimoStore.todosLosDecimos.filter((d) => {
    if (soloGanadores.value && !d.ganador) return false;
    if (!q) return true;
    return d.numero.toLowerCase().includes(q) || d.descripcion.toLowerCase().includes(q);
  });

  const factor = ordenAscendente.value ? 1 : -1;

  return [...filtrados].sort((a, b) => {
    switch (criterioOrden.value) {
      case "numero":
        return a.numero.localeCompare(b.numero) * factor;
      case "terminacion": {
        const termA = a.numero.slice(-1);
        const termB = b.numero.slice(-1);
        if (termA !== termB) {
          return termA.localeCompare(termB) * factor;
        }
        return a.numero.localeCompare(b.numero);
      }
      case "apuesta":
        if (a.apuesta !== b.apuesta) {
          return (a.apuesta - b.apuesta) * factor;
        }
        return a.numero.localeCompare(b.numero);
      case "premiado":
        if (a.ganador !== b.ganador) {
          return (Number(a.ganador) - Number(b.ganador)) * factor;
        }
        return a.numero.localeCompare(b.numero);
      case "reciente":
      default: {
        const fechaA = new Date(a.createdAt ?? a.fechaCompra).getTime();
        const fechaB = new Date(b.createdAt ?? b.fechaCompra).getTime();
        if (fechaA !== fechaB) {
          return (fechaA - fechaB) * factor;
        }
        return a.numero.localeCompare(b.numero);
      }
    }
  });
});

const escanearDecimo = async () => {
  const resultado = await iniciarScanner();
  if (resultado?.success) {
    const guardado = await procesarResultado(decimoStore, { apuesta: 20 });
    if (guardado) {
      toast.exito("Décimo añadido", `Número ${guardado.numero} guardado con 20 €.`);
    } else {
      toast.aviso("Código no reconocido", "No se detectó un número válido de 5 dígitos.");
    }
  } else if (resultado?.error) {
    toast.error("Error al escanear", resultado.error);
  }
};

const abrirDetalle = (decimo: Decimo) => {
  decimoSeleccionado.value = decimo;
  dialogDetalleAbierto.value = true;
};

const editarDecimo = (id: string) => {
  dialogDetalleAbierto.value = false;
  void router.push(`/editar/${id}`);
};

const pedirEliminar = async (id: string) => {
  const decimo = decimoStore.todosLosDecimos.find((d) => d.id === id);
  if (!decimo) return;
  decimoAEliminar.value = decimo;
  if (dialogDetalleAbierto.value) {
    dialogDetalleAbierto.value = false;
    await nextTick();
  }
  dialogEliminarAbierto.value = true;
};

const confirmarEliminacion = () => {
  if (!decimoAEliminar.value) return;
  const numero = decimoAEliminar.value.numero;
  decimoStore.eliminarDecimo(decimoAEliminar.value.id);
  dialogEliminarAbierto.value = false;
  decimoAEliminar.value = null;
  toast.info("Décimo eliminado", `Se ha borrado el número ${numero}.`);
};

const formatearFecha = (fecha: Date | string) => {
  return new Intl.DateTimeFormat("es-ES", {
    dateStyle: "medium",
  }).format(new Date(fecha));
};
</script>

<template>
  <div class="space-y-4">
    <!-- Resumen compacto estilo boleto -->
    <section class="rounded-2xl bg-linear-to-br from-red-800 via-red-700 to-amber-700 text-white p-4 shadow-md">
      <div class="flex items-center justify-between mb-3">
        <div>
          <p class="text-xs uppercase tracking-wider text-amber-200/90 font-semibold">Tu cartera navideña</p>
          <p class="text-2xl font-bold mt-0.5">{{ formatearImporte(resumen.totalInvertido) }} € invertidos</p>
        </div>
        <div class="text-right">
          <span class="text-xs text-amber-100/80 block">Balance</span>
          <span class="text-lg font-bold" :class="resumen.balance >= 0 ? 'text-emerald-300' : 'text-amber-200'">
            {{ resumen.balance >= 0 ? "+" : "" }}{{ formatearImporte(resumen.balance) }} €
          </span>
        </div>
      </div>

      <div class="grid grid-cols-3 gap-2 pt-2.5 border-t border-white/15 text-center">
        <div>
          <span class="text-[11px] text-white/75 block">Décimos</span>
          <span class="text-sm font-bold">{{ resumen.cantidadDecimos }}</span>
        </div>
        <div>
          <span class="text-[11px] text-white/75 block">Ganado</span>
          <span class="text-sm font-bold text-emerald-300">{{ formatearImporte(resumen.totalGanado) }} €</span>
        </div>
        <div>
          <span class="text-[11px] text-white/75 block">Premiados</span>
          <span class="text-sm font-bold">{{ resumen.porcentajeGanados }}%</span>
        </div>
      </div>
    </section>

    <!-- Comprobador automático / bajo demanda de premios -->
    <section class="rounded-2xl border border-(--border-soft) bg-(--bg-surface) p-3 space-y-2">
      <div class="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          @click="comprobarAhora(true)"
          :disabled="comprobando || sorteoFinalizado"
          :title="sorteoFinalizado ? 'El sorteo ya ha finalizado' : 'Comprobar premios ahora'"
          class="flex-1 min-w-40 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3.5 py-2 flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': comprobando }" />
          <span>{{ comprobando ? "Comprobando..." : sorteoFinalizado ? "Sorteo finalizado" : "Comprobar premios" }}</span>
        </button>

        <div class="flex items-center gap-1.5 flex-wrap">
          <label for="intervalo-premios" class="sr-only">Frecuencia de comprobación</label>
          <div class="relative">
            <select
              id="intervalo-premios"
              v-model.number="intervaloSeleccionado"
              :disabled="sorteoFinalizado"
              class="app-select appearance-none rounded-xl border border-(--border-soft) bg-(--bg-app) pl-3 pr-8 py-2 text-xs font-medium text-(--text-main) focus:outline-none focus:ring-2 focus:ring-amber-500/50 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <option v-for="op in intervalosComprobacion" :key="op.valor" :value="op.valor">
                {{ op.label }}
              </option>
            </select>
            <ChevronDown class="select-chevron w-3.5 h-3.5 text-(--text-muted) absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none transition-transform duration-200" />
          </div>
        </div>
      </div>

      <p v-if="sorteoFinalizado" class="text-[11px] text-(--text-muted) px-0.5">
        Refresco deshabilitado porque el sorteo ya ha finalizado.
      </p>

      <div v-if="ultimaComprobacion || ultimoError" class="flex items-center justify-between gap-2 text-[11px] px-0.5">
        <span v-if="ultimaComprobacion" class="text-(--text-muted)">
          Última comprobación: <strong class="text-(--text-main)">{{ formatearHora(ultimaComprobacion) }}</strong>
        </span>
        <span v-if="ultimoError" class="text-red-600 dark:text-red-400 truncate">
          {{ ultimoError }}
        </span>
      </div>
    </section>

    <!-- Barra de búsqueda y acciones rápidas -->
    <section class="flex items-center gap-2">
      <div class="relative flex-1">
        <Search class="w-4 h-4 text-(--text-muted) absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          v-model="busqueda"
          type="search"
          placeholder="Buscar número o nota..."
          class="w-full rounded-xl border border-(--border-soft) bg-(--bg-surface) pl-9 pr-3 py-2 text-sm text-(--text-main) placeholder:text-(--text-muted) focus:outline-none focus:ring-2 focus:ring-amber-500/50"
        />
      </div>

      <button
        type="button"
        @click="soloGanadores = !soloGanadores"
        :title="soloGanadores ? 'Mostrar todos' : 'Solo premiados'"
        class="px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        :class="
          soloGanadores
            ? 'bg-emerald-600 text-white border-emerald-700'
            : 'bg-(--bg-surface) text-(--text-main) border-(--border-soft) hover:bg-(--bg-muted)'
        "
      >
        <Filter class="w-3.5 h-3.5" />
        <span>Premiados</span>
      </button>

      <button
        type="button"
        @click="escanearDecimo"
        :disabled="estadoScanner === 'escaneando'"
        title="Escanear código"
        class="p-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white transition-colors cursor-pointer shrink-0 disabled:opacity-50"
      >
        <Camera class="w-4 h-4" />
      </button>

      <router-link
        to="/nuevo"
        title="Añadir décimo"
        class="p-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white transition-colors shrink-0"
      >
        <Plus class="w-4 h-4" />
      </router-link>
    </section>

    <!-- Listado de décimos -->
    <section class="space-y-2.5">
      <div class="flex items-center justify-between gap-2 px-0.5">
        <h2 class="text-sm font-semibold text-(--text-muted) uppercase tracking-wider">Tus décimos ({{ decimosVisibles.length }})</h2>

        <div class="flex items-center gap-1.5">
          <label for="orden-decimos" class="sr-only">Ordenar décimos por</label>
          <div class="relative">
            <select
              id="orden-decimos"
              v-model="criterioOrden"
              @change="alCambiarCriterio"
              class="app-select appearance-none rounded-lg border border-(--border-soft) bg-(--bg-surface) pl-3 pr-8 py-1.5 text-xs font-medium text-(--text-main) focus:outline-none focus:ring-2 focus:ring-amber-500/50 cursor-pointer"
            >
              <option value="reciente">Orden añadido</option>
              <option value="numero">Número</option>
              <option value="terminacion">Terminación</option>
              <option value="apuesta">Cantidad jugada</option>
              <option value="premiado">Premiados</option>
            </select>
            <ChevronDown class="select-chevron w-3.5 h-3.5 text-(--text-muted) absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none transition-transform duration-200" />
          </div>

          <button
            type="button"
            @click="ordenAscendente = !ordenAscendente"
            :title="ordenAscendente ? 'Orden ascendente' : 'Orden descendente'"
            :aria-label="ordenAscendente ? 'Cambiar a orden descendente' : 'Cambiar a orden ascendente'"
            class="p-1.5 rounded-lg border border-(--border-soft) bg-(--bg-surface) text-(--text-main) hover:bg-(--bg-muted) transition-colors cursor-pointer"
          >
            <ArrowUpAZ v-if="ordenAscendente" class="w-4 h-4" />
            <ArrowDownAZ v-else class="w-4 h-4" />
          </button>
        </div>
      </div>

      <div v-if="decimosVisibles.length > 0" class="space-y-2">
        <DecimoCard
          v-for="decimo in decimosVisibles"
          :key="decimo.id"
          :decimo="decimo"
          @seleccionar="abrirDetalle"
          @editar="editarDecimo"
          @eliminar="pedirEliminar"
        />
      </div>

      <!-- Estado vacío -->
      <div v-else class="rounded-2xl border border-dashed border-(--border-soft) bg-(--bg-surface) py-10 px-4 text-center">
        <div class="w-12 h-12 rounded-full bg-(--bg-muted) flex items-center justify-center mx-auto mb-3">
          <Ticket class="w-6 h-6 text-amber-600" />
        </div>
        <h3 class="text-sm font-semibold text-(--text-main)">
          {{ busqueda || soloGanadores ? "Sin coincidencias" : "Aún no tienes décimos" }}
        </h3>
        <p class="text-xs text-(--text-muted) mt-1 mb-4">
          {{
            busqueda || soloGanadores
              ? "Prueba a limpiar el filtro o la búsqueda."
              : "Añade tu primer número para llevar el control del sorteo."
          }}
        </p>
        <router-link
          v-if="!busqueda && !soloGanadores"
          to="/nuevo"
          class="inline-flex items-center gap-1.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-semibold px-4 py-2.5 transition-colors"
        >
          <Plus class="w-4 h-4" />
          Añadir primer décimo
        </router-link>
      </div>
    </section>

    <!-- Diálogo de detalle del décimo -->
    <AppDialog
      v-model:abierto="dialogDetalleAbierto"
      :titulo="decimoSeleccionado ? `Décimo ${decimoSeleccionado.numero}` : 'Detalle'"
      subtitulo="Información y acciones rápidas"
    >
      <div v-if="decimoSeleccionado" class="space-y-3">
        <div class="rounded-xl p-3.5 bg-(--bg-muted) border border-(--border-soft) flex items-center justify-between">
          <div>
            <span class="text-xs text-(--text-muted) block">Número jugado</span>
            <span class="numero-decimo text-2xl font-bold">{{ decimoSeleccionado.numero }}</span>
          </div>
          <div class="text-right">
            <span class="text-xs text-(--text-muted) block">Importe</span>
            <span class="text-lg font-bold">{{ formatearImporte(decimoSeleccionado.apuesta) }} €</span>
          </div>
        </div>

        <div class="space-y-1.5 text-xs">
          <div class="flex justify-between gap-2">
            <span class="text-(--text-muted)">Origen:</span>
            <span class="font-medium">
              {{ decimoSeleccionado.regalado ? "Regalado (0 € invertidos)" : "Comprado" }}
            </span>
          </div>
          <div v-if="(decimoSeleccionado.recargo ?? 0) > 0 && !decimoSeleccionado.regalado" class="flex justify-between gap-2">
            <span class="text-(--text-muted)">Recargo:</span>
            <span class="font-medium">{{ formatearImporte(decimoSeleccionado.recargo ?? 0) }} €</span>
          </div>
          <div class="flex justify-between gap-2">
            <span class="text-(--text-muted)">Estado:</span>
            <span class="font-semibold" :class="decimoSeleccionado.ganador ? 'text-emerald-600 dark:text-emerald-400' : ''">
              {{ decimoSeleccionado.ganador ? "Premiado" : "Pendiente / Sin premio" }}
            </span>
          </div>
          <div v-if="decimoSeleccionado.ganador && decimoSeleccionado.premio !== undefined" class="flex justify-between gap-2">
            <span class="text-(--text-muted)">Premio:</span>
            <span class="font-bold text-emerald-600 dark:text-emerald-400">
              {{ formatearImporte(decimoSeleccionado.premio) }} €
              <template v-if="decimoSeleccionado.categoriaPremio"> ({{ decimoSeleccionado.categoriaPremio }})</template>
            </span>
          </div>
          <!-- Tipo de premio (aproximación, terminación, centena, etc.) -->
          <div
            v-if="decimoSeleccionado.ganador && decimoSeleccionado.tipoPremio && decimoSeleccionado.tipoPremio !== 'principal'"
            class="flex justify-between gap-2"
          >
            <span class="text-(--text-muted)">Tipo:</span>
            <span
              class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
              :class="
                getTipoPremioInfo(decimoSeleccionado.tipoPremio).bgColor + ' ' + getTipoPremioInfo(decimoSeleccionado.tipoPremio).color
              "
            >
              <component :is="getTipoPremioInfo(decimoSeleccionado.tipoPremio).icon" class="w-3 h-3" />
              {{ getTipoPremioInfo(decimoSeleccionado.tipoPremio).label }}
              <span v-if="decimoSeleccionado.premioReferencia" class="text-[10px] opacity-80"
                >({{ getReferenciaLabel(decimoSeleccionado.premioReferencia) }})</span
              >
            </span>
          </div>
          <div class="flex justify-between gap-2">
            <span class="text-(--text-muted)">Fecha:</span>
            <span class="font-medium">{{ formatearFecha(decimoSeleccionado.fechaCompra) }}</span>
          </div>
          <div class="flex justify-between gap-2">
            <span class="text-(--text-muted)">Nota:</span>
            <span class="font-medium text-right">
              {{ decimoSeleccionado.descripcion || "Sin descripción" }}
            </span>
          </div>
          <div v-if="decimoSeleccionado.codigoBarras" class="flex justify-between gap-2">
            <span class="text-(--text-muted)">Código:</span>
            <span class="font-mono text-[11px] truncate max-w-48">
              {{ decimoSeleccionado.codigoBarras }}
            </span>
          </div>
        </div>
      </div>

      <template #footer="{ cerrar }">
        <button
          v-if="decimoSeleccionado"
          type="button"
          @click="editarDecimo(decimoSeleccionado.id)"
          class="px-3 py-2 rounded-xl text-xs font-semibold bg-(--bg-muted) text-(--text-main) hover:opacity-90 flex items-center gap-1.5 cursor-pointer"
        >
          <Pencil class="w-3.5 h-3.5" />
          Editar
        </button>

        <button
          v-if="decimoSeleccionado"
          type="button"
          @click="pedirEliminar(decimoSeleccionado.id)"
          class="px-3 py-2 rounded-xl text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center gap-1.5 cursor-pointer"
        >
          <Trash2 class="w-3.5 h-3.5" />
          Eliminar
        </button>

        <button
          type="button"
          @click="cerrar"
          autofocus
          class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-(--bg-muted) border border-(--border-soft) cursor-pointer"
        >
          Cerrar
        </button>
      </template>
    </AppDialog>

    <!-- Diálogo de confirmación para eliminar -->
    <AppDialog
      v-model:abierto="dialogEliminarAbierto"
      titulo="¿Eliminar este décimo?"
      :subtitulo="
        decimoAEliminar ? `Se eliminará el número ${decimoAEliminar.numero} (${formatearImporte(decimoAEliminar.apuesta)} €).` : ''
      "
    >
      <p class="text-xs text-(--text-muted)">Esta acción no se puede deshacer.</p>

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
          @click="confirmarEliminacion"
          class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-red-700 hover:bg-red-800 text-white cursor-pointer"
        >
          Eliminar
        </button>
      </template>
    </AppDialog>
  </div>
</template>
