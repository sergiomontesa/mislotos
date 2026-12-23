<script setup lang="ts">
import { useRoute } from "vue-router";
import { BarChart3, Settings, Ticket, Trophy } from "@lucide/vue";

const route = useRoute();

// Pestañas principales de la aplicación
const tabs = [
  { to: "/", name: "dashboard", label: "Décimos", icon: Ticket },
  { to: "/premios", name: "premios", label: "Premios", icon: Trophy },
  { to: "/estadisticas", name: "estadisticas", label: "Resumen", icon: BarChart3 },
  { to: "/ajustes", name: "ajustes", label: "Ajustes", icon: Settings },
] as const;
</script>

<template>
  <nav
    aria-label="Navegación principal"
    class="fixed bottom-0 inset-x-0 z-30 border-t border-(--border-soft) bg-(--bg-surface)/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
  >
    <div class="max-w-lg mx-auto grid grid-cols-4 h-15">
      <router-link
        v-for="tab in tabs"
        :key="tab.name"
        :to="tab.to"
        class="flex flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors"
        :class="route.name === tab.name ? 'text-red-700 dark:text-amber-400' : 'text-(--text-muted) hover:text-(--text-main)'"
      >
        <component :is="tab.icon" class="w-5 h-5" :stroke-width="route.name === tab.name ? 2.3 : 1.8" />
        <span>{{ tab.label }}</span>
      </router-link>
    </div>
  </nav>
</template>
