/**
 * Enrutador para la aplicación móvil de gestión de décimos de Lotería de Navidad
 * Utiliza Vue Router 4 con rutas anidadas
 */

import { createRouter, createWebHistory } from "vue-router";
import type { RouteRecordRaw } from "vue-router";

const routes: Array<RouteRecordRaw> = [
  {
    path: "/",
    name: "dashboard",
    component: () => import("@/views/Dashboard.vue"),
    meta: { titulo: "Panel Principal" },
  },
  {
    path: "/nuevo",
    name: "nuevo-decimo",
    component: () => import("@/views/NuevoDecimo.vue"),
    meta: { titulo: "Nuevo Décimo" },
  },
  {
    path: "/editar/:id",
    name: "editar-decimo",
    component: () => import("@/views/NuevoDecimo.vue"),
    meta: { titulo: "Editar Décimo" },
  },
  {
    path: "/premios",
    name: "premios",
    component: () => import("@/views/Premios.vue"),
    meta: { titulo: "Premios" },
  },
  {
    path: "/estadisticas",
    name: "estadisticas",
    component: () => import("@/views/Estadisticas.vue"),
    meta: { titulo: "Estadísticas" },
  },
  {
    path: "/ajustes",
    name: "ajustes",
    component: () => import("@/views/Ajustes.vue"),
    meta: { titulo: "Ajustes" },
  },
  {
    path: "/:pathMatch(.*)*",
    redirect: "/",
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(_to, _from, _savedPosition) {
    return { top: 0 };
  },
});

export default router;
