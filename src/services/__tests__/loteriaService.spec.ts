import { describe, expect, it } from "vite-plus/test";
import { useLoteriaService } from "@/services/loteriaService";
import premios2026 from "@/config/mislotos-premios-2026.json";

describe("loteriaService.verificarPremio - pedrea vs terminación del Gordo", () => {
  it("mantiene la pedrea en 1000 € por billete (100 €/décimo) cuando no coincide con terminación del Gordo", () => {
    const service = useLoteriaService();
    service.cargarPremiosDesdeObjeto({
      status: "4",
      "79432": "4000000",
      "00013": "1000",
    });

    const resultado = service.verificarPremio("00013");

    expect(resultado.esPremiado).toBe(true);
    expect(resultado.premio).toBe("1000");
    expect(resultado.tipoPremio).toBe("pedrea");
    expect(resultado.categoria).toBe("Pedrea");
  });

  it("suma el reintegro (1200 €) cuando coincide con la terminación de 2 cifras del Gordo", () => {
    const service = useLoteriaService();
    service.cargarPremiosDesdeObjeto({
      status: "4",
      "79432": "4000000",
      "12332": "1000",
    });

    const resultado = service.verificarPremio("12332");

    expect(resultado.esPremiado).toBe(true);
    expect(resultado.premio).toBe("1200");
    expect(resultado.tipoPremio).toBe("terminacion");
    expect(resultado.premioReferencia).toBe("1er_premio");
  });

  it("clasifica Pedrea + Terminación como tipo pedrea y no como premio principal", () => {
    const service = useLoteriaService();
    service.cargarPremiosDesdeObjeto({
      status: "4",
      "11076": "4000000",
      "10006": "1200|Pedrea + Terminación",
    });

    const resultado = service.verificarPremio("10006");

    expect(resultado.esPremiado).toBe(true);
    expect(resultado.premio).toBe("1200");
    expect(resultado.tipoPremio).toBe("pedrea");
    expect(resultado.categoria).toBe("Pedrea + Terminación");
  });

  it("verifica que mislotos-premios-2026.json contiene exactamente los 13 premios principales", () => {
    const entradas = Object.values(premios2026.premios);
    const principales = entradas.filter((p) => p.tipoPremio === "principal");

    expect(premios2026.version).toBe(2);
    expect(premios2026.totalPremios).toBe(entradas.length);
    expect(principales).toHaveLength(13);
    expect(principales.filter((p) => p.importeBillete >= 4000000)).toHaveLength(1);
    expect(principales.filter((p) => p.importeBillete >= 1250000 && p.importeBillete < 4000000)).toHaveLength(1);
    expect(principales.filter((p) => p.importeBillete >= 500000 && p.importeBillete < 1250000)).toHaveLength(1);
    expect(principales.filter((p) => p.importeBillete >= 200000 && p.importeBillete < 500000)).toHaveLength(2);
    expect(principales.filter((p) => p.importeBillete >= 60000 && p.importeBillete < 200000)).toHaveLength(8);
  });
});
