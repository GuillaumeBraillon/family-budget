import { describe, it, expect } from "vitest";
import { escapeCsv, formatNumberFr } from "../hooks/useCsvExport";

describe("escapeCsv", () => {
  it("entoure de guillemets et double les guillemets internes", () => {
    expect(escapeCsv("Courses")).toBe('"Courses"');
    expect(escapeCsv('Dit "bonjour"; ok')).toBe('"Dit ""bonjour""; ok"');
    expect(escapeCsv("")).toBe('""');
  });

  it("neutralise les formules (=, +, -, @, tabulation, retour chariot)", () => {
    expect(escapeCsv('=HYPERLINK("http://x","clic")')).toBe('"\'=HYPERLINK(""http://x"",""clic"")"');
    expect(escapeCsv("+33 6")).toBe('"\'+33 6"');
    expect(escapeCsv("-1+2")).toBe('"\'-1+2"');
    expect(escapeCsv("@SUM(A1)")).toBe('"\'@SUM(A1)"');
    expect(escapeCsv("\t=1")).toBe('"\'\t=1"');
    expect(escapeCsv("\r=1")).toBe('"\'\r=1"');
  });

  it("laisse intactes les valeurs ordinaires, dates comprises", () => {
    expect(escapeCsv("2026-12-08")).toBe('"2026-12-08"');
    expect(escapeCsv("Loyer = 800")).toBe('"Loyer = 800"');
  });
});

describe("formatNumberFr", () => {
  it("utilise la virgule et garde le signe des montants (non échappés)", () => {
    expect(formatNumberFr(1234.5)).toBe("1234,50");
    expect(formatNumberFr(-12)).toBe("-12,00");
    expect(formatNumberFr(3.14159, 3)).toBe("3,142");
  });
});
