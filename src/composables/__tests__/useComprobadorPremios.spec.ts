import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { createPinia, setActivePinia } from "pinia";
import { useDecimoStore } from "@/stores/decimoStore";
import { useComprobadorPremios } from "@/composables/useComprobadorPremios";

function crearLocalStorageMock() {
  const storage = new Map<string, string>();
  return {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      storage.set(key, value);
    },
    removeItem: (key: string) => {
      storage.delete(key);
    },
    clear: () => {
      storage.clear();
    },
  };
}

describe("useComprobadorPremios - exportar, importar y borrar premios", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", crearLocalStorageMock());
    vi.stubEnv("VITE_LOTERIA_PERMITIR_IMPORTAR_PREMIOS", "true");
    vi.stubEnv("VITE_LOTERIA_SORTEO_FINALIZADO", "false");
    setActivePinia(createPinia());
    const { limpiarListaPremios } = useComprobadorPremios();
    limpiarListaPremios();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("importa premios en formato MisLotos, exporta a JSON y recalcula los décimos", () => {
    const decimoStore = useDecimoStore();
    decimoStore.anyadirDecimo({
      codigoBarras: "",
      numero: "71250",
      apuesta: 20,
      descripcion: "Décimo de prueba",
      fechaCompra: new Date(),
      ganador: false,
    });

    const { importarPremiosJson, exportarPremiosJson, premiosLista } = useComprobadorPremios();

    const jsonEntrada = JSON.stringify({
      app: "MisLotos",
      tipo: "premios",
      version: 1,
      premios: {
        status: "4",
        "71250": "4000000|El Gordo",
        invalido: "no-valido",
      },
    });

    const resultado = importarPremiosJson(jsonEntrada, "reemplazar");

    expect(resultado.importados).toBe(1);
    expect(resultado.omitidos).toBe(1);
    expect(resultado.decimosPremiados).toBe(1);
    expect(premiosLista.value).toHaveLength(1);
    expect(premiosLista.value[0]?.numero).toBe("71250");
    expect(decimoStore.todosLosDecimos[0]?.ganador).toBe(true);
    expect(decimoStore.todosLosDecimos[0]?.premio).toBe(400000);

    const exportado = JSON.parse(exportarPremiosJson()) as {
      app: string;
      tipo: string;
      version: number;
      estadoSorteo: string;
      totalPremios: number;
      premios: Record<
        string,
        {
          importeBillete: number;
          importeDecimo: number;
          categoria: string;
          tipoPremio: string | null;
        }
      >;
    };
    expect(exportado.app).toBe("MisLotos");
    expect(exportado.tipo).toBe("premios");
    expect(exportado.version).toBe(2);
    expect(exportado.estadoSorteo).toBe("4");
    expect(exportado.totalPremios).toBe(1);
    expect(exportado.premios["71250"]).toEqual({
      importeBillete: 4000000,
      importeDecimo: 400000,
      categoria: "El Gordo",
      tipoPremio: "principal",
    });

    // Verificar que el formato v2 exportado se vuelve a importar sin pérdidas
    const reimportado = importarPremiosJson(JSON.stringify(exportado), "reemplazar");
    expect(reimportado.importados).toBe(1);
    expect(reimportado.decimosPremiados).toBe(1);
  });

  it("combina premios en formato plano sin borrar los anteriores y permite limpiarlos", () => {
    const { importarPremiosJson, limpiarListaPremios, premiosLista } = useComprobadorPremios();

    importarPremiosJson(JSON.stringify({ status: "4", "12345": "1000|Pedrea" }), "reemplazar");
    const segundo = importarPremiosJson(JSON.stringify({ "54321": "60000|5.º premio" }), "combinar");

    expect(segundo.importados).toBe(1);
    expect(premiosLista.value.map((p) => p.numero).sort()).toEqual(["12345", "54321"]);

    limpiarListaPremios();
    expect(premiosLista.value).toHaveLength(0);
  });

  it("lanza error si el JSON no es un objeto válido", () => {
    const { importarPremiosJson } = useComprobadorPremios();
    expect(() => importarPremiosJson("[]", "combinar")).toThrow();
  });

  it("impide importar premios si VITE_LOTERIA_PERMITIR_IMPORTAR_PREMIOS no está activada", () => {
    vi.stubEnv("VITE_LOTERIA_PERMITIR_IMPORTAR_PREMIOS", "false");
    const { importarPremiosHabilitado, importarPremiosJson } = useComprobadorPremios();

    expect(importarPremiosHabilitado.value).toBe(false);
    expect(() => importarPremiosJson(JSON.stringify({ "71250": "4000000|El Gordo" }), "reemplazar")).toThrow();
  });

  it("impide el refresco cuando VITE_LOTERIA_SORTEO_FINALIZADO es true", async () => {
    vi.stubEnv("VITE_LOTERIA_SORTEO_FINALIZADO", "true");
    vi.stubEnv("VITE_LOTERIA_PREMIOS_JSON_FILE", "");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const { sorteoFinalizado, comprobarAhora } = useComprobadorPremios();
    expect(sorteoFinalizado.value).toBe(true);

    const resultado = await comprobarAhora(true);
    expect(resultado).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("devuelve false si la fuente json apunta a un fichero inexistente en src/config", async () => {
    vi.stubEnv("VITE_LOTERIA_FUENTE_PREMIOS", "json");
    vi.stubEnv("VITE_LOTERIA_PREMIOS_JSON_FILE", "no-existe.json");

    const decimoStore = useDecimoStore();
    decimoStore.actualizarConfiguracion({ fuentePremios: "json" });

    const { comprobarAhora, cargarPremiosDesdeConfigJson, ultimoError } = useComprobadorPremios();
    expect(cargarPremiosDesdeConfigJson()).toBe(false);

    const ok = await comprobarAhora(false);
    expect(ok).toBe(false);
    expect(ultimoError.value).toContain("VITE_LOTERIA_PREMIOS_JSON_FILE");
  });

  it("persiste los premios importados en localStorage y los restaura bajo demanda", () => {
    const { importarPremiosJson, restaurarPremiosLocales, premiosLista } = useComprobadorPremios();
    importarPremiosJson(JSON.stringify({ status: "4", "71250": "4000000|El Gordo" }), "reemplazar");

    // Simular reinicio de estado en memoria limpiando solo la referencia del servicio sin borrar localStorage
    const restaurado = restaurarPremiosLocales();
    expect(restaurado).toBe(true);
    expect(premiosLista.value).toHaveLength(1);
    expect(premiosLista.value[0]?.numero).toBe("71250");
  });
});
