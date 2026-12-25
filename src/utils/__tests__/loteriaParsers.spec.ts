import { describe, expect, it } from "vite-plus/test";
import { parsearHtmlRtve, type LoteriaJson } from "@/utils/loteriaParsers";

describe("parsearHtmlRtve", () => {
  it("carga únicamente las filas con tipo P e ignora las filas con tipo T", () => {
    const html = `
      <table id="millares">
        <tr><th>Número</th><th>Tipo</th><th>Premio</th></tr>
        <tr><td>71250</td><td>P</td><td>4.000.000 €</td></tr>
        <tr><td>71251</td><td>T</td><td>20.000 €</td></tr>
        <tr><td>00345</td><td>p</td><td>1.000 €</td></tr>
        <tr><td>12345</td><td>t</td><td>200 €</td></tr>
      </table>
    `;

    const diccionario: LoteriaJson = { status: "4" };
    parsearHtmlRtve(html, diccionario);

    expect(diccionario).toEqual({
      status: "4",
      "71250": "4000000",
      "00345": "1000",
    });
  });

  it("extrae todas las columnas anidadas de table#millares y carga <td>P</td> y <td>PT</td> (omite T)", () => {
    const html = `
      <table id="millares">
        <tbody>
          <tr>
            <td class="col">
              <table>
                <tbody>
                  <tr><th colspan="3">0</th></tr>
                  <tr><td class="n">6</td><td>T</td><td class="p">200€</td></tr>
                  <tr><td class="n">13</td><td>P</td><td class="p">1.000€</td></tr>
                  <tr><td class="n">76</td><td>PT</td><td class="p">2.200€</td></tr>
                  <tr><td class="n">91</td><td>P</td><td class="p">1.000€</td></tr>
                </tbody>
              </table>
            </td>
            <td class="col">
              <table>
                <tbody>
                  <tr><th colspan="3">1</th></tr>
                  <tr><td class="n">188</td><td>P</td><td class="p">1.000€</td></tr>
                  <tr><td class="n">196</td><td>T</td><td class="p">200€</td></tr>
                </tbody>
              </table>
            </td>
          </tr>
        </tbody>
      </table>
    `;

    const diccionario: LoteriaJson = { status: "4" };
    parsearHtmlRtve(html, diccionario);

    expect(diccionario).toEqual({
      status: "4",
      "00013": "1000",
      "00076": "2200|Pedrea + Terminación",
      "00091": "1000",
      "00188": "1000",
    });
  });

  it("decodifica entidades HTML numéricas como &#x20AC; sin concatenar el 20 al importe", () => {
    const html = `
      <table id="millares">
        <tbody>
          <tr>
            <td class="col">
              <table>
                <tbody>
                  <tr><th colspan="3">0</th></tr>&#13;
                  <tr><td class="n">13</td><td>P</td><td class="p">1.000&#x20AC;</td></tr>&#13;
                  <tr><td class="n">6</td><td>T</td><td class="p">200&#x20AC;</td></tr>&#13;
                </tbody>
              </table>
            </td>
          </tr>
        </tbody>
      </table>
    `;

    const diccionario: LoteriaJson = { status: "4" };
    parsearHtmlRtve(html, diccionario);

    expect(diccionario).toEqual({
      status: "4",
      "00013": "1000",
    });
  });

  it("parsea correctamente los premios principales de RTVE en celda única con colspan=3", () => {
    const html = `
      <table id="millares">
        <tbody>
          <tr>
            <td class="col">
              <table>
                <tbody>
                  <tr><th colspan="3">9</th></tr>&#13;
                  <tr><td class="n">9.439</td><td>T</td><td class="p">1.000&#x20AC;</td></tr>&#13;
                  <tr class="p5"><td colspan="3"><b class="n">9.445</b><br>5&#xBA; Premio<br><b class="p">60.000&#x20AC;</b></td></tr>&#13;
                  <tr><td class="n">9.446</td><td>T</td><td class="p">200&#x20AC;</td></tr>&#13;
                </tbody>
              </table>
            </td>
          </tr>
        </tbody>
      </table>
    `;

    const diccionario: LoteriaJson = { status: "4" };
    parsearHtmlRtve(html, diccionario);

    expect(diccionario).toEqual({
      status: "4",
      "09445": "60000",
    });
  });
});
