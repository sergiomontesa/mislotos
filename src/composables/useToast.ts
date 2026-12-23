/**
 * Composable para gestionar avisos tipo toast modernos y cerrables
 */
import { readonly, ref } from "vue";
import { generarId } from "@/utils/id";

export type TipoToast = "exito" | "error" | "aviso" | "info";

export interface ToastItem {
  id: string;
  tipo: TipoToast;
  titulo: string;
  mensaje?: string;
  duracion: number;
}

const toasts = ref<ToastItem[]>([]);
const ultimoAnuncio = ref("");
const timers = new Map<string, ReturnType<typeof setTimeout>>();

/** Programar autocierre de un toast */
function programarCierre(id: string, duracion: number): void {
  if (duracion <= 0) return;
  const existente = timers.get(id);
  if (existente) clearTimeout(existente);

  const timer = setTimeout(() => {
    cerrarToast(id);
  }, duracion);
  timers.set(id, timer);
}

/** Cerrar un toast concreto */
export function cerrarToast(id: string): void {
  const timer = timers.get(id);
  if (timer) {
    clearTimeout(timer);
    timers.delete(id);
  }
  toasts.value = toasts.value.filter((t) => t.id !== id);
}

/** Pausar autocierre mientras el usuario interactúa o enfoca */
export function pausarToast(id: string): void {
  const timer = timers.get(id);
  if (timer) {
    clearTimeout(timer);
    timers.delete(id);
  }
}

/** Reanudar autocierre al perder foco/hover */
export function reanudarToast(id: string): void {
  const item = toasts.value.find((t) => t.id === id);
  if (item && item.duracion > 0) {
    programarCierre(id, 2500);
  }
}

/** Mostrar un nuevo aviso toast */
export function mostrarToast(opciones: { tipo?: TipoToast; titulo: string; mensaje?: string; duracion?: number }): string {
  const id = generarId();
  const duracion = opciones.duracion ?? 4500;
  const nuevo: ToastItem = {
    id,
    tipo: opciones.tipo ?? "info",
    titulo: opciones.titulo,
    mensaje: opciones.mensaje,
    duracion,
  };

  toasts.value = [...toasts.value.slice(-3), nuevo];
  ultimoAnuncio.value = opciones.mensaje ? `${opciones.titulo}. ${opciones.mensaje}` : opciones.titulo;

  programarCierre(id, duracion);
  return id;
}

export function useToast() {
  return {
    toasts: readonly(toasts),
    ultimoAnuncio: readonly(ultimoAnuncio),
    mostrarToast,
    cerrarToast,
    pausarToast,
    reanudarToast,
    exito: (titulo: string, mensaje?: string) => mostrarToast({ tipo: "exito", titulo, mensaje }),
    error: (titulo: string, mensaje?: string) => mostrarToast({ tipo: "error", titulo, mensaje, duracion: 6000 }),
    aviso: (titulo: string, mensaje?: string) => mostrarToast({ tipo: "aviso", titulo, mensaje }),
    info: (titulo: string, mensaje?: string) => mostrarToast({ tipo: "info", titulo, mensaje }),
  };
}
