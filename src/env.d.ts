/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_LOTERIA_FAKE_PREMIOS?: string;
  readonly VITE_LOTERIA_FUENTE_PREMIOS?: string;
  readonly VITE_LOTERIA_SORTEO_FINALIZADO?: string;
  readonly VITE_LOTERIA_PERMITIR_IMPORTAR_PREMIOS?: string;
  readonly VITE_LOTERIA_PREMIOS_JSON_FILE?: string;
  readonly [key: `VITE_LOTERIA_FAKE_PREMIO_${string}`]: string | undefined;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare const __APP_VERSION__: string;

declare module "*.vue" {
  import type { DefineComponent } from "vue";
  const component: DefineComponent<object, object, unknown>;
  export default component;
}
