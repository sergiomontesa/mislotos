<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watch } from "vue";
import { Moon, Sun, Ticket } from "@lucide/vue";
import { useDecimoStore } from "@/stores/decimoStore";
import { useComprobadorPremios } from "@/composables/useComprobadorPremios";
import BottomNav from "@/components/BottomNav.vue";
import ToastContainer from "@/components/ToastContainer.vue";

const decimoStore = useDecimoStore();
const appVersion = __APP_VERSION__;
const { sorteoFinalizado, cargarPremiosDesdeConfigJson, restaurarPremiosLocales, configurarAutoComprobacion, detenerAutoComprobacion } =
  useComprobadorPremios();

const isDark = computed(() => decimoStore.configuracion.temaOscuro);

const aplicarTema = (oscuro: boolean) => {
  document.documentElement.classList.toggle("dark", oscuro);
};

watch(isDark, (oscuro) => {
  aplicarTema(oscuro);
});

onMounted(() => {
  aplicarTema(isDark.value);
  const cargadoConfig = sorteoFinalizado.value ? cargarPremiosDesdeConfigJson() : false;
  if (!cargadoConfig) {
    restaurarPremiosLocales();
  }
  configurarAutoComprobacion(decimoStore.configuracion.intervaloComprobacionMinutos);
});

onBeforeUnmount(() => {
  detenerAutoComprobacion();
});

const toggleDarkMode = () => {
  decimoStore.actualizarConfiguracion({ temaOscuro: !isDark.value });
};
</script>

<template>
  <div id="app" class="min-h-dvh flex flex-col bg-(--bg-app) text-(--text-main)">
    <!-- Cabecera compacta común (respeta safe-area-inset-top en Android/iOS edge-to-edge) -->
    <header class="sticky top-0 z-20 border-b border-(--border-soft) bg-(--bg-surface)/95 backdrop-blur-md pt-[env(safe-area-inset-top)]">
      <div class="max-w-lg mx-auto px-4 h-13 flex items-center justify-between">
        <router-link to="/" class="flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-lg bg-linear-to-br from-red-700 to-amber-600 flex items-center justify-center shadow-sm">
            <Ticket class="w-4 h-4 text-white" />
          </div>
          <div class="leading-tight">
            <span class="font-bold text-base tracking-tight flex items-baseline gap-1.5">
              <span>MisLotos</span>
              <span class="text-[11px] font-medium text-(--text-muted)">v{{ appVersion }}</span>
            </span>
            <span class="text-[11px] text-(--text-muted) block">Lotería de Navidad 2026</span>
          </div>
        </router-link>

        <button
          type="button"
          @click="toggleDarkMode"
          :aria-label="isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
          class="p-2 rounded-lg border border-(--border-soft) bg-(--bg-muted) text-(--text-main) hover:opacity-80 transition-opacity cursor-pointer"
        >
          <Sun v-if="isDark" class="w-4 h-4 text-amber-400" />
          <Moon v-else class="w-4 h-4 text-stone-700" />
        </button>
      </div>
    </header>

    <!-- Contenido principal con margen inferior para la barra fija -->
    <main class="flex-1 w-full max-w-lg mx-auto px-4 pt-4 pb-22">
      <router-view />
    </main>

    <!-- Barra de navegación inferior -->
    <BottomNav />

    <!-- Avisos toast modernos y cerrables -->
    <ToastContainer />
  </div>
</template>
