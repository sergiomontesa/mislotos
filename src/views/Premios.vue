<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import {
  ArrowDownAZ,
  ArrowUpAZ,
  Camera,
  ChevronDown,
  RefreshCw,
  Search,
  Trash2,
  Trophy,
  X,
  BadgeCheck,
  Target,
  Repeat,
  RefreshCcw,
  RotateCcw,
} from "@lucide/vue";
import PaginacionLista from "@/components/PaginacionLista.vue";
import { useDecimoStore } from "@/stores/decimoStore";
import { useComprobadorPremios } from "@/composables/useComprobadorPremios";
import { useScanner } from "@/composables/useScanner";
import { useToast } from "@/composables/useToast";
import {
  calcularPremioTrasImpuestos,
  formatearImporte,
  MINIMO_EXENTO_IMPUESTOS,
  parsearImporte,
  sanitizarEntradaImporte,
} from "@/utils/moneda";
import type { CriterioOrdenPremios, FiltroPremios, TipoPremio, PremioReferencia } from "@/types/decimo";

const tamanyosPagina = [25, 50, 100, 200];
const opcionesFiltroPremios: Array<{ valor: FiltroPremios; label: string }> = [
  { valor: "todos", label: "Todos los premios" },
  { valor: "sin_pedrea", label: "Ocultar pedrea" },
  { valor: "principal", label: "Premios principales" },
  { valor: "pedrea", label: "Solo pedrea" },
];

const decimoStore = useDecimoStore();
const toast = useToast();
const { estado: estadoScanner, iniciarScanner, formatearDecimoDeCodigo } = useScanner();
const {
  comprobando,
  ultimaComprobacion,
  ultimoError,
  yaInicializado,
  sorteoFinalizado,
  premiosLista,
  comprobarAhora,
  limpiarListaPremios,
  verificarNumero,
} = useComprobadorPremios();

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

const busqueda = ref("");
const paginaActual = ref(1);
const numeroRapido = ref("");
const apuestaRapidaTexto = ref("20");

const tamanyoPagina = computed<number>({
  get: () => decimoStore.configuracion.premiosTamanyoPagina ?? 50,
  set: (valor: number) => {
    decimoStore.actualizarConfiguracion({ premiosTamanyoPagina: valor });
    paginaActual.value = 1;
  },
});

const filtroPremios = computed<FiltroPremios>({
  get: () => decimoStore.configuracion.premiosFiltro ?? (decimoStore.configuracion.premiosOcultarPedrea ? "sin_pedrea" : "todos"),
  set: (valor: FiltroPremios) => {
    decimoStore.actualizarConfiguracion({
      premiosFiltro: valor,
      premiosOcultarPedrea: valor === "sin_pedrea",
    });
    paginaActual.value = 1;
  },
});

const criterioOrden = computed<CriterioOrdenPremios>({
  get: () => decimoStore.configuracion.premiosOrdenCriterio ?? "importe",
  set: (valor: CriterioOrdenPremios) => {
    decimoStore.actualizarConfiguracion({ premiosOrdenCriterio: valor });
  },
});

const ordenAscendente = computed<boolean>({
  get: () => decimoStore.configuracion.premiosOrdenAscendente ?? false,
  set: (valor: boolean) => {
    decimoStore.actualizarConfiguracion({ premiosOrdenAscendente: valor });
  },
});

const numerosPropios = computed(() => new Set(decimoStore.todosLosDecimos.map((d) => d.numero)));

const alEscribirNumeroRapido = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const limpio = input.value.replace(/\D/g, "").slice(0, 5);
  numeroRapido.value = limpio;
  input.value = limpio;
};

const alEscribirApuestaRapida = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const limpio = sanitizarEntradaImporte(input.value);
  apuestaRapidaTexto.value = limpio;
  input.value = limpio;
};

const apuestaRapidaNumero = computed(() => parsearImporte(apuestaRapidaTexto.value) ?? 20);

const escanearNumeroRapido = async () => {
  const resultado = await iniciarScanner();
  if (resultado?.success && resultado.data) {
    const { numero: extraido, valido } = formatearDecimoDeCodigo(resultado.data);
    if (valido) {
      numeroRapido.value = extraido;
      toast.exito("Código leído", `Número ${extraido} listo para comprobar.`);
    } else {
      toast.aviso("Código no reconocido", "No se detectó un número de 5 dígitos en el código.");
    }
  } else if (resultado?.error) {
    toast.error("No se pudo escanear", resultado.error);
  }
};

const resultadoRapido = computed(() => {
  if (!/^\d{5}$/.test(numeroRapido.value)) {
    return null;
  }
  return verificarNumero(numeroRapido.value, apuestaRapidaNumero.value);
});

const alCambiarCriterio = () => {
  const ascendentePorDefecto = criterioOrden.value === "numero" || criterioOrden.value === "terminacion";
  decimoStore.actualizarConfiguracion({
    premiosOrdenCriterio: criterioOrden.value,
    premiosOrdenAscendente: ascendentePorDefecto,
  });
  paginaActual.value = 1;
};

const esPremioPedrea = (importeBillete: number, categoria: string, tipoPremio: TipoPremio | null): boolean => {
  if (tipoPremio === "pedrea") return true;
  if (tipoPremio !== null) return false;
  return importeBillete === 1000 || categoria.toLowerCase().includes("pedrea");
};

const premiosFiltradosYOrdenados = computed(() => {
  const q = busqueda.value.trim().toLowerCase();
  const filtroActual = filtroPremios.value;

  const filtrados = premiosLista.value.filter((p) => {
    const esPedrea = esPremioPedrea(p.importeBillete, p.categoria, p.tipoPremio);
    switch (filtroActual) {
      case "sin_pedrea":
        if (esPedrea) return false;
        break;
      case "principal":
        if (p.tipoPremio !== "principal" && !(p.tipoPremio === null && p.importeBillete >= 60000)) return false;
        break;
      case "pedrea":
        if (!esPedrea) return false;
        break;
      case "todos":
      default:
        break;
    }

    if (!q) return true;
    return p.numero.includes(q) || p.categoria.toLowerCase().includes(q);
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
      case "importe":
      default:
        if (a.importeBillete !== b.importeBillete) {
          return (a.importeBillete - b.importeBillete) * factor;
        }
        return a.numero.localeCompare(b.numero);
    }
  });
});

const totalPaginas = computed(() => Math.max(1, Math.ceil(premiosFiltradosYOrdenados.value.length / tamanyoPagina.value)));

const premiosVisibles = computed(() => {
  const inicio = (paginaActual.value - 1) * tamanyoPagina.value;
  return premiosFiltradosYOrdenados.value.slice(inicio, inicio + tamanyoPagina.value);
});

const irAPagina = (nuevaPagina: number) => {
  const destino = Math.min(Math.max(1, nuevaPagina), totalPaginas.value);
  paginaActual.value = destino;
  window.scrollTo({ top: 0, behavior: "smooth" });
};

watch([busqueda, ordenAscendente], () => {
  paginaActual.value = 1;
});

watch(totalPaginas, (total) => {
  if (paginaActual.value > total) {
    paginaActual.value = total;
  }
});

const formatearHora = (fecha: Date) => {
  return new Intl.DateTimeFormat("es-ES", {
    timeStyle: "medium",
  }).format(fecha);
};

const limpiarPremios = () => {
  limpiarListaPremios();
  paginaActual.value = 1;
  toast.info("Lista limpiada", "Se han borrado los premios actuales.");
};

onMounted(() => {
  const esAutomatico = (decimoStore.configuracion.intervaloComprobacionMinutos ?? 0) > 0;
  if (esAutomatico && !yaInicializado.value && premiosLista.value.length === 0 && !comprobando.value) {
    void comprobarAhora(false);
  }
});
</script>

<template>
  <div class="space-y-4">
    <!-- Cabecera y refresco de premios -->
    <section class="rounded-2xl border border-(--border-soft) bg-(--bg-surface) p-3.5 space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <div>
          <h1 class="text-base font-bold">Números Premiados</h1>
          <p class="text-[11px] text-(--text-muted)">Importes por décimo estándar (20 €) y por billete</p>
        </div>
        <span class="rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 px-2.5 py-0.5 text-xs font-bold">
          {{ premiosLista.length }}
        </span>
      </div>

      <div class="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          @click="comprobarAhora(true)"
          :disabled="comprobando || sorteoFinalizado"
          :title="sorteoFinalizado ? 'El sorteo ya ha finalizado' : 'Actualizar lista de premios'"
          class="flex-1 min-w-36 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3.5 py-2 flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': comprobando }" />
          <span>{{ comprobando ? "Actualizando..." : sorteoFinalizado ? "Sorteo finalizado" : "Actualizar premios" }}</span>
        </button>

        <button
          v-if="!sorteoFinalizado && premiosLista.length > 0"
          type="button"
          @click="limpiarPremios"
          :disabled="comprobando"
          title="Borrar lista de premios actuales"
          aria-label="Borrar lista de premios actuales"
          class="p-2 rounded-xl border border-(--border-soft) bg-(--bg-app) text-(--text-muted) hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer disabled:opacity-50"
        >
          <Trash2 class="w-4 h-4" />
        </button>
      </div>

      <p v-if="sorteoFinalizado" class="text-[11px] text-(--text-muted) px-0.5">
        Refresco deshabilitado porque el sorteo ya ha finalizado. Puedes importar premios desde Ajustes.
      </p>

      <div v-if="ultimaComprobacion || ultimoError" class="flex items-center justify-between gap-2 text-[11px] px-0.5">
        <span v-if="ultimaComprobacion" class="text-(--text-muted)">
          Última actualización: <strong class="text-(--text-main)">{{ formatearHora(ultimaComprobacion) }}</strong>
        </span>
        <span v-if="ultimoError" class="text-red-600 dark:text-red-400 truncate">
          {{ ultimoError }}
        </span>
      </div>
    </section>

    <!-- Comprobador rápido de cualquier número (sin guardarlo) -->
    <section class="rounded-2xl border border-(--border-soft) bg-(--bg-surface) p-3.5 space-y-2.5">
      <div>
        <h2 class="text-xs font-bold uppercase tracking-wider text-(--text-muted)">Comprobar un número rápido</h2>
      </div>

      <div class="flex items-center gap-2">
        <div class="relative flex-1">
          <label for="numero-rapido" class="sr-only">Número de 5 dígitos a comprobar</label>
          <input
            id="numero-rapido"
            :value="numeroRapido"
            @input="alEscribirNumeroRapido"
            type="text"
            inputmode="numeric"
            maxlength="5"
            placeholder="00000"
            class="numero-decimo w-full rounded-xl border border-(--border-soft) bg-(--bg-app) pl-3 pr-8 py-2 text-sm font-bold text-(--text-main) focus:outline-none focus:ring-2 focus:ring-amber-500/50"
          />
          <button
            v-if="numeroRapido"
            type="button"
            @click="numeroRapido = ''"
            title="Borrar número"
            aria-label="Borrar número"
            class="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-(--text-muted) hover:text-(--text-main) hover:bg-(--bg-muted) cursor-pointer"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>

        <div class="relative w-26 shrink-0">
          <label for="apuesta-rapida" class="sr-only">Importe jugado en euros</label>
          <input
            id="apuesta-rapida"
            :value="apuestaRapidaTexto"
            @input="alEscribirApuestaRapida"
            type="text"
            inputmode="decimal"
            placeholder="20"
            class="w-full rounded-xl border border-(--border-soft) bg-(--bg-app) pl-3 pr-7 py-2 text-xs font-semibold text-(--text-main) focus:outline-none focus:ring-2 focus:ring-amber-500/50"
          />
          <span class="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-(--text-muted) pointer-events-none"> € </span>
        </div>

        <button
          type="button"
          @click="escanearNumeroRapido"
          :disabled="estadoScanner === 'escaneando'"
          title="Escanear décimo"
          aria-label="Escanear décimo para comprobar"
          class="shrink-0 rounded-xl bg-amber-600 hover:bg-amber-700 text-white p-2.5 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60"
        >
          <Camera class="w-4 h-4" />
        </button>
      </div>

      <div
        v-if="resultadoRapido"
        class="rounded-xl border px-3 py-2 text-xs"
        :class="
          resultadoRapido.encontrado
            ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
            : 'border-(--border-soft) bg-(--bg-app) text-(--text-muted)'
        "
      >
        <template v-if="resultadoRapido.encontrado">
          <p class="font-bold">
            ¡Premiado! {{ formatearImporte(resultadoRapido.premioCalculado) }} € para {{ formatearImporte(apuestaRapidaNumero) }} € jugados
          </p>
          <p class="text-[11px] opacity-90">
            {{ resultadoRapido.categoria }} · {{ formatearImporte(resultadoRapido.importeBillete) }} € / billete
          </p>
          <!-- Mostrar tipo de premio en comprobación rápida -->
          <div v-if="resultadoRapido.tipoPremio && resultadoRapido.tipoPremio !== 'principal'" class="flex items-center gap-1.5 mt-1.5">
            <span
              class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
              :class="getTipoPremioInfo(resultadoRapido.tipoPremio).bgColor + ' ' + getTipoPremioInfo(resultadoRapido.tipoPremio).color"
            >
              <component :is="getTipoPremioInfo(resultadoRapido.tipoPremio).icon" class="w-2.5 h-2.5" />
              {{ getTipoPremioInfo(resultadoRapido.tipoPremio).label }}
              <span v-if="resultadoRapido.premioReferencia" class="text-[9px] opacity-80"
                >({{ getReferenciaLabel(resultadoRapido.premioReferencia) }})</span
              >
            </span>
          </div>
        </template>
        <template v-else>
          <p>El número <strong class="numero-decimo">{{ resultadoRapido.numero }}</strong> no aparece premiado en la lista actual.</p>
        </template>
      </div>
    </section>

    <!-- Búsqueda -->
    <section>
      <div class="relative">
        <Search class="w-4 h-4 text-(--text-muted) absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          v-model="busqueda"
          type="text"
          inputmode="search"
          placeholder="Buscar número o categoría..."
          class="w-full rounded-xl border border-(--border-soft) bg-(--bg-surface) pl-9 pr-9 py-2 text-sm text-(--text-main) placeholder:text-(--text-muted) focus:outline-none focus:ring-2 focus:ring-amber-500/50"
        />
        <button
          v-if="busqueda"
          type="button"
          @click="busqueda = ''"
          title="Borrar búsqueda"
          aria-label="Borrar búsqueda"
          class="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-(--text-muted) hover:text-(--text-main) hover:bg-(--bg-muted) transition-colors cursor-pointer"
        >
          <X class="w-4 h-4" />
        </button>
      </div>
    </section>

    <!-- Listado de premios con filtros y ordenación -->
    <section class="space-y-2.5">
      <div class="space-y-2 px-0.5">
        <h2 class="text-sm font-semibold text-(--text-muted) uppercase tracking-wider">
          Resultados ({{ premiosFiltradosYOrdenados.length }})
        </h2>

        <div class="grid grid-cols-2 sm:grid-cols-12 gap-2">
          <div class="col-span-2 sm:col-span-4">
            <label for="filtro-premios" class="block text-[11px] font-medium text-(--text-muted) mb-1">Filtro</label>
            <div class="relative">
              <select
                id="filtro-premios"
                v-model="filtroPremios"
                class="app-select w-full appearance-none rounded-lg border border-(--border-soft) bg-(--bg-surface) pl-2.5 pr-7 py-1.5 text-xs font-medium text-(--text-main) focus:outline-none focus:ring-2 focus:ring-amber-500/50 cursor-pointer"
              >
                <option v-for="opcion in opcionesFiltroPremios" :key="opcion.valor" :value="opcion.valor">
                  {{ opcion.label }}
                </option>
              </select>
              <ChevronDown
                class="select-chevron w-3.5 h-3.5 text-(--text-muted) absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none transition-transform duration-200"
              />
            </div>
          </div>

          <div class="col-span-1 sm:col-span-3">
            <label for="tamanyo-pagina-premios" class="block text-[11px] font-medium text-(--text-muted) mb-1">Paginar</label>
            <div class="relative">
              <select
                id="tamanyo-pagina-premios"
                v-model.number="tamanyoPagina"
                class="app-select w-full appearance-none rounded-lg border border-(--border-soft) bg-(--bg-surface) pl-2.5 pr-7 py-1.5 text-xs font-medium text-(--text-main) focus:outline-none focus:ring-2 focus:ring-amber-500/50 cursor-pointer"
              >
                <option v-for="n in tamanyosPagina" :key="n" :value="n">{{ n }} / pág</option>
              </select>
              <ChevronDown
                class="select-chevron w-3.5 h-3.5 text-(--text-muted) absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none transition-transform duration-200"
              />
            </div>
          </div>

          <div class="col-span-1 sm:col-span-5">
            <label for="orden-premios" class="block text-[11px] font-medium text-(--text-muted) mb-1">Ordenar</label>
            <div class="flex items-center gap-1.5">
              <div class="relative flex-1 min-w-0">
                <select
                  id="orden-premios"
                  v-model="criterioOrden"
                  @change="alCambiarCriterio"
                  class="app-select w-full appearance-none rounded-lg border border-(--border-soft) bg-(--bg-surface) pl-2.5 pr-7 py-1.5 text-xs font-medium text-(--text-main) focus:outline-none focus:ring-2 focus:ring-amber-500/50 cursor-pointer"
                >
                  <option value="importe">Importe del premio</option>
                  <option value="numero">Número</option>
                  <option value="terminacion">Terminación</option>
                </select>
                <ChevronDown
                  class="select-chevron w-3.5 h-3.5 text-(--text-muted) absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none transition-transform duration-200"
                />
              </div>

              <button
                type="button"
                @click="ordenAscendente = !ordenAscendente"
                :title="ordenAscendente ? 'Orden ascendente' : 'Orden descendente'"
                :aria-label="ordenAscendente ? 'Cambiar a orden descendente' : 'Cambiar a orden ascendente'"
                class="shrink-0 p-1.5 rounded-lg border border-(--border-soft) bg-(--bg-surface) text-(--text-main) hover:bg-(--bg-muted) transition-colors cursor-pointer"
              >
                <ArrowUpAZ v-if="ordenAscendente" class="w-4 h-4" />
                <ArrowDownAZ v-else class="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div v-if="premiosVisibles.length > 0" class="space-y-2">
        <!-- Paginación superior -->
        <PaginacionLista :pagina-actual="paginaActual" :total-paginas="totalPaginas" @cambiar="irAPagina" />

        <article
          v-for="premio in premiosVisibles"
          :key="premio.numero"
          class="rounded-xl border px-3.5 py-3 flex items-center justify-between gap-3 transition-colors"
          :class="
            numerosPropios.has(premio.numero)
              ? 'bg-emerald-50/70 border-emerald-300 dark:bg-emerald-950/30 dark:border-emerald-800'
              : 'bg-(--bg-surface) border-(--border-soft)'
          "
        >
          <div class="flex items-center gap-3 min-w-0 flex-1">
            <div
              class="shrink-0 rounded-lg px-2.5 py-1.5 border text-center"
              :class="
                numerosPropios.has(premio.numero)
                  ? 'bg-emerald-600 text-white border-emerald-700'
                  : 'bg-(--bg-muted) text-(--text-main) border-(--border-soft)'
              "
            >
              <span class="numero-decimo text-base font-bold leading-none block">
                {{ premio.numero }}
              </span>
            </div>

            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                  {{ formatearImporte(premio.importeDecimo) }} € / décimo
                </span>
                <span
                  v-if="numerosPropios.has(premio.numero)"
                  class="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[11px] font-semibold"
                >
                  <Trophy class="w-3 h-3" />
                  Lo tienes
                </span>
                <!-- Badge de tipo de premio -->
                <span
                  v-if="premio.tipoPremio && premio.tipoPremio !== 'principal'"
                  class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                  :class="getTipoPremioInfo(premio.tipoPremio).bgColor + ' ' + getTipoPremioInfo(premio.tipoPremio).color"
                >
                  <component :is="getTipoPremioInfo(premio.tipoPremio).icon" class="w-2.5 h-2.5" />
                  {{ getTipoPremioInfo(premio.tipoPremio).label }}
                  <span v-if="premio.premioReferencia" class="text-[9px] opacity-80"
                    >({{ getReferenciaLabel(premio.premioReferencia) }})</span
                  >
                </span>
              </div>
              <p class="text-xs text-(--text-muted) truncate mt-0.5">
                {{ premio.categoria }} · {{ formatearImporte(premio.importeBillete) }} € / billete
              </p>
              <p v-if="premio.importeDecimo > MINIMO_EXENTO_IMPUESTOS" class="text-[11px] text-(--text-muted) mt-0.5">
                Tras impuestos:
                <strong class="text-(--text-main)">{{ formatearImporte(calcularPremioTrasImpuestos(premio.importeDecimo)) }} €</strong>
              </p>
            </div>
          </div>
        </article>

        <!-- Paginación inferior -->
        <PaginacionLista :pagina-actual="paginaActual" :total-paginas="totalPaginas" @cambiar="irAPagina" />
      </div>

      <!-- Estado vacío -->
      <div v-else class="rounded-2xl border border-dashed border-(--border-soft) bg-(--bg-surface) py-10 px-4 text-center">
        <div class="w-12 h-12 rounded-full bg-(--bg-muted) flex items-center justify-center mx-auto mb-3">
          <Trophy class="w-6 h-6 text-amber-600" />
        </div>
        <h3 class="text-sm font-semibold text-(--text-main)">
          {{ busqueda ? "Sin coincidencias" : "Sin premios cargados" }}
        </h3>
        <p class="text-xs text-(--text-muted) mt-1">
          {{
            busqueda ? "Prueba con otro número o limpia la búsqueda." : "Pulsa «Actualizar premios» para consultar la fuente seleccionada."
          }}
        </p>
      </div>
    </section>
  </div>
</template>
