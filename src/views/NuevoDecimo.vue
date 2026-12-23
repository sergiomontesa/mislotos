<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ArrowLeft, Camera, Gift, Plus, Save, X } from "@lucide/vue";
import { useDecimoStore } from "@/stores/decimoStore";
import { useScanner } from "@/composables/useScanner";
import { useToast } from "@/composables/useToast";
import { formatearImporte, parsearImporte, sanitizarEntradaImporte } from "@/utils/moneda";

const route = useRoute();
const router = useRouter();
const decimoStore = useDecimoStore();
const { estado: estadoScanner, iniciarScanner, formatearDecimoDeCodigo } = useScanner();
const toast = useToast();

const decimoIdEdicion = computed(() => (typeof route.params.id === "string" ? route.params.id : null));
const esEdicion = computed(() => Boolean(decimoIdEdicion.value));

const numero = ref("");
const codigoBarras = ref("");
const apuestaTexto = ref("20");
const recargoTexto = ref("0");
const regalado = ref(false);
const descripcion = ref("");

const errorNumero = ref("");
const errorApuesta = ref("");
const errorRecargo = ref("");

const importesRapidos = [20, 10, 5, 2];

const apuestaNumero = computed(() => parsearImporte(apuestaTexto.value));
const recargoNumero = computed(() => {
  if (regalado.value || !recargoTexto.value.trim()) {
    return 0;
  }
  return parsearImporte(recargoTexto.value);
});

// Vista previa de 5 dígitos rellena con puntos
const numeroPreview = computed(() => numero.value.padEnd(5, "•").split(""));

onMounted(() => {
  if (!decimoIdEdicion.value) return;
  const existente = decimoStore.todosLosDecimos.find((d) => d.id === decimoIdEdicion.value);
  if (!existente) {
    toast.aviso("Décimo no encontrado", "El décimo que intentas editar no existe.");
    router.replace("/");
    return;
  }
  numero.value = existente.numero;
  codigoBarras.value = existente.codigoBarras || "";
  apuestaTexto.value = formatearImporte(existente.apuesta);
  regalado.value = Boolean(existente.regalado);
  recargoTexto.value = formatearImporte(existente.recargo ?? 0);
  descripcion.value = existente.descripcion || "";
});

// Mantener solo dígitos y coma decimal española en el importe
const alEscribirApuesta = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const limpio = sanitizarEntradaImporte(input.value);
  apuestaTexto.value = limpio;
  input.value = limpio;
  const valor = parsearImporte(limpio);
  if (errorApuesta.value && valor !== null && valor >= 0.01 && valor <= 1000) {
    errorApuesta.value = "";
  }
};

const seleccionarImporteRapido = (importe: number) => {
  apuestaTexto.value = String(importe);
  errorApuesta.value = "";
};

// Mantener solo dígitos y coma decimal española en el recargo
const alEscribirRecargo = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const limpio = sanitizarEntradaImporte(input.value);
  recargoTexto.value = limpio;
  input.value = limpio;
  const valor = limpio.trim() ? parsearImporte(limpio) : 0;
  if (errorRecargo.value && valor !== null && valor >= 0 && valor <= 1000) {
    errorRecargo.value = "";
  }
};

// Mantener solo dígitos en el número de décimo
const alEscribirNumero = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const limpio = input.value.replace(/\D/g, "").slice(0, 5);
  numero.value = limpio;
  input.value = limpio;
  if (errorNumero.value && /^\d{5}$/.test(limpio)) {
    errorNumero.value = "";
  }
};

const escanearCodigo = async () => {
  const resultado = await iniciarScanner();
  if (resultado?.success && resultado.data) {
    codigoBarras.value = resultado.data;
    const { numero: extraido, valido } = formatearDecimoDeCodigo(resultado.data);
    if (valido) {
      numero.value = extraido;
      errorNumero.value = "";
      toast.exito("Código leído", `Número ${extraido} rellenado automáticamente.`);
    } else {
      toast.aviso("Código leído", "No se detectó un número de 5 dígitos en el código.");
    }
  } else if (resultado?.error) {
    toast.error("No se pudo escanear", resultado.error);
  }
};

const validar = (): boolean => {
  errorNumero.value = "";
  errorApuesta.value = "";
  errorRecargo.value = "";

  if (!/^\d{5}$/.test(numero.value)) {
    errorNumero.value = "Introduce exactamente 5 dígitos (ej. 03456).";
  }
  if (apuestaNumero.value === null || apuestaNumero.value < 0.01 || apuestaNumero.value > 1000) {
    errorApuesta.value = "Introduce un importe válido entre 0,01 € y 1.000 €.";
  }
  if (!regalado.value && (recargoNumero.value === null || recargoNumero.value < 0 || recargoNumero.value > 1000)) {
    errorRecargo.value = "Introduce un recargo válido entre 0 € y 1.000 €.";
  }
  return !errorNumero.value && !errorApuesta.value && !errorRecargo.value;
};

const guardar = (permanecer: boolean) => {
  if (!validar() || apuestaNumero.value === null || recargoNumero.value === null) {
    toast.aviso("Revisa los datos", "Introduce un número de 5 dígitos e importes válidos.");
    return;
  }

  const numeroGuardado = numero.value;

  if (decimoIdEdicion.value) {
    decimoStore.actualizarDecimo(decimoIdEdicion.value, {
      numero: numeroGuardado,
      codigoBarras: codigoBarras.value.trim(),
      apuesta: apuestaNumero.value,
      recargo: regalado.value ? 0 : recargoNumero.value,
      regalado: regalado.value,
      descripcion: descripcion.value.trim(),
    });
    toast.exito("Décimo actualizado", `Se han guardado los cambios del ${numeroGuardado}.`);
    router.push("/");
    return;
  }

  decimoStore.anyadirDecimo({
    numero: numeroGuardado,
    codigoBarras: codigoBarras.value.trim(),
    apuesta: apuestaNumero.value,
    recargo: regalado.value ? 0 : recargoNumero.value,
    regalado: regalado.value,
    descripcion: descripcion.value.trim(),
    fechaCompra: new Date(),
    ganador: false,
  });

  toast.exito("Décimo guardado", `Número ${numeroGuardado} añadido a tu cartera.`);

  if (permanecer) {
    numero.value = "";
    codigoBarras.value = "";
    recargoTexto.value = "0";
    regalado.value = false;
    descripcion.value = "";
    return;
  }

  router.push("/");
};
</script>

<template>
  <div class="space-y-4">
    <!-- Cabecera de vista -->
    <div class="flex items-center justify-between">
      <router-link to="/" class="inline-flex items-center gap-1.5 text-xs font-semibold text-(--text-muted) hover:text-(--text-main)">
        <ArrowLeft class="w-4 h-4" />
        Volver
      </router-link>
      <h1 class="text-base font-bold">{{ esEdicion ? "Editar Décimo" : "Nuevo Décimo" }}</h1>
      <span class="w-12" />
    </div>

    <!-- Tarjeta previa del número -->
    <div class="rounded-2xl bg-linear-to-r from-red-800 to-amber-700 text-white p-4 flex items-center justify-between shadow-sm">
      <div>
        <span class="text-[11px] uppercase tracking-wider text-amber-200/90 block"> Número del sorteo </span>
        <div class="flex items-center gap-1.5 mt-1.5">
          <span
            v-for="(digito, idx) in numeroPreview"
            :key="idx"
            class="numero-decimo w-8 h-10 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center text-lg font-bold"
          >
            {{ digito }}
          </span>
        </div>
      </div>

      <div class="text-right">
        <span class="text-[11px] text-amber-100/80 block">Juegas</span>
        <span class="text-xl font-bold">{{ formatearImporte(apuestaNumero ?? 0) }} €</span>
      </div>
    </div>

    <!-- Formulario compacto -->
    <form @submit.prevent="guardar(false)" class="rounded-2xl border border-(--border-soft) bg-(--bg-surface) p-4 space-y-4">
      <div>
        <label for="numero" class="block text-xs font-semibold text-(--text-muted) mb-1.5"> Número (5 dígitos) </label>
        <div class="flex gap-2">
          <div class="relative flex-1">
            <input
              id="numero"
              :value="numero"
              @input="alEscribirNumero"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              maxlength="5"
              placeholder="00000"
              class="numero-decimo w-full rounded-xl border border-(--border-soft) bg-(--bg-app) pl-3.5 pr-9 py-2.5 text-lg font-bold text-(--text-main) focus:outline-none focus:ring-2 focus:ring-amber-500/60"
            />
            <button
              v-if="numero"
              type="button"
              @click="
                numero = '';
                errorNumero = '';
              "
              title="Borrar número"
              aria-label="Borrar número"
              class="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-(--text-muted) hover:text-(--text-main) hover:bg-(--bg-muted) transition-colors cursor-pointer"
            >
              <X class="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            @click="escanearCodigo"
            :disabled="estadoScanner === 'escaneando'"
            class="px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Camera class="w-4 h-4" />
            <span>Escanear</span>
          </button>
        </div>
        <p v-if="errorNumero" class="text-red-600 dark:text-red-400 text-xs mt-1">
          {{ errorNumero }}
        </p>
      </div>

      <div>
        <label for="apuesta" class="block text-xs font-semibold text-(--text-muted) mb-1.5"> Importe jugado (€) </label>
        <div class="flex items-center gap-2 mb-2">
          <button
            v-for="importe in importesRapidos"
            :key="importe"
            type="button"
            @click="seleccionarImporteRapido(importe)"
            class="flex-1 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer"
            :class="
              apuestaNumero === importe
                ? 'bg-red-700 text-white border-red-800'
                : 'bg-(--bg-muted) text-(--text-main) border-(--border-soft) hover:border-amber-500'
            "
          >
            {{ importe }} €
          </button>
        </div>
        <div class="relative">
          <input
            id="apuesta"
            :value="apuestaTexto"
            @input="alEscribirApuesta"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            placeholder="20,00"
            class="w-full rounded-xl border border-(--border-soft) bg-(--bg-app) pl-3.5 pr-9 py-2 text-sm font-semibold text-(--text-main) focus:outline-none focus:ring-2 focus:ring-amber-500/60"
          />
          <button
            v-if="apuestaTexto"
            type="button"
            @click="
              apuestaTexto = '';
              errorApuesta = '';
            "
            title="Borrar importe"
            aria-label="Borrar importe"
            class="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-(--text-muted) hover:text-(--text-main) hover:bg-(--bg-muted) transition-colors cursor-pointer"
          >
            <X class="w-4 h-4" />
          </button>
        </div>
        <p v-if="errorApuesta" class="text-red-600 dark:text-red-400 text-xs mt-1">
          {{ errorApuesta }}
        </p>
      </div>

      <!-- Checkbox de décimo regalado y campo de recargo -->
      <div class="space-y-3 pt-1">
        <label
          for="regalado"
          class="flex items-center gap-2.5 rounded-xl border border-(--border-soft) bg-(--bg-app) px-3.5 py-2.5 cursor-pointer select-none"
        >
          <input
            id="regalado"
            v-model="regalado"
            type="checkbox"
            class="h-4 w-4 rounded border-(--border-soft) accent-red-700 cursor-pointer"
          />
          <Gift class="w-4 h-4 text-amber-600 shrink-0" />
          <div class="min-w-0">
            <span class="text-xs font-semibold text-(--text-main) block"> Me lo han regalado </span>
            <span class="text-[11px] text-(--text-muted) block"> No contará en el dinero invertido </span>
          </div>
        </label>

        <div>
          <label for="recargo" class="block text-xs font-semibold text-(--text-muted) mb-1.5">
            Recargo (€) — cuenta en invertido, no en premios
          </label>
          <div class="relative">
            <input
              id="recargo"
              :value="regalado ? '0' : recargoTexto"
              @input="alEscribirRecargo"
              :disabled="regalado"
              type="text"
              inputmode="decimal"
              autocomplete="off"
              placeholder="0,00"
              class="w-full rounded-xl border border-(--border-soft) bg-(--bg-app) pl-3.5 pr-9 py-2 text-sm font-semibold text-(--text-main) focus:outline-none focus:ring-2 focus:ring-amber-500/60 disabled:opacity-50"
            />
            <button
              v-if="!regalado && recargoTexto"
              type="button"
              @click="
                recargoTexto = '';
                errorRecargo = '';
              "
              title="Borrar recargo"
              aria-label="Borrar recargo"
              class="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-(--text-muted) hover:text-(--text-main) hover:bg-(--bg-muted) transition-colors cursor-pointer"
            >
              <X class="w-4 h-4" />
            </button>
          </div>
          <p v-if="errorRecargo" class="text-red-600 dark:text-red-400 text-xs mt-1">
            {{ errorRecargo }}
          </p>
        </div>
      </div>

      <div>
        <label for="descripcion" class="block text-xs font-semibold text-(--text-muted) mb-1.5"> Nota / Descripción (opcional) </label>
        <div class="relative">
          <input
            id="descripcion"
            v-model="descripcion"
            type="text"
            maxlength="80"
            placeholder="Ej: Décimo del trabajo, familia..."
            class="w-full rounded-xl border border-(--border-soft) bg-(--bg-app) pl-3.5 pr-9 py-2 text-sm text-(--text-main) placeholder:text-(--text-muted) focus:outline-none focus:ring-2 focus:ring-amber-500/60"
          />
          <button
            v-if="descripcion"
            type="button"
            @click="descripcion = ''"
            title="Borrar descripción"
            aria-label="Borrar descripción"
            class="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-(--text-muted) hover:text-(--text-main) hover:bg-(--bg-muted) transition-colors cursor-pointer"
          >
            <X class="w-4 h-4" />
          </button>
        </div>
      </div>

      <div v-if="codigoBarras" class="text-[11px] text-(--text-muted) truncate">
        Código leído: <span class="font-mono">{{ codigoBarras }}</span>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
        <button
          type="submit"
          class="w-full rounded-xl bg-red-700 hover:bg-red-800 text-white font-semibold text-sm py-2.5 flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Save class="w-4 h-4" />
          {{ esEdicion ? "Guardar cambios" : "Guardar décimo" }}
        </button>

        <button
          v-if="!esEdicion"
          type="button"
          @click="guardar(true)"
          class="w-full rounded-xl border border-(--border-soft) bg-(--bg-muted) hover:opacity-90 text-(--text-main) font-semibold text-sm py-2.5 flex items-center justify-center gap-2 transition-opacity cursor-pointer"
        >
          <Plus class="w-4 h-4" />
          Guardar y añadir otro
        </button>

        <button
          type="button"
          @click="router.push('/')"
          class="w-full rounded-xl border border-(--border-soft) bg-transparent hover:bg-(--bg-muted) text-(--text-muted) hover:text-(--text-main) font-semibold text-sm py-2.5 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          :class="{ 'sm:col-span-2': !esEdicion }"
        >
          <X class="w-4 h-4" />
          Cancelar
        </button>
      </div>
    </form>
  </div>
</template>
