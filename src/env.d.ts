/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_LOTERIA_FAKE_PREMIOS?: string;
  readonly VITE_LOTERIA_FUENTE_PREMIOS?: string;
  readonly [key: `VITE_LOTERIA_FAKE_PREMIO_${string}`]: string | undefined;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module "*.vue" {
  import type { DefineComponent } from "vue";
  const component: DefineComponent<object, object, unknown>;
  export default component;
}
