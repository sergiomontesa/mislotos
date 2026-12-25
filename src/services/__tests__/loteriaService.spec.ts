import { describe, expect, it } from "vite-plus/test";
import { useLoteriaService } from "@/services/loteriaService";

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
});
