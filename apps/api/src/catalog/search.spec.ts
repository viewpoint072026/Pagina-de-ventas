import { normalize, slugify } from "../common/text";
import { discountPercent, formatCop } from "../common/money";
import { expandQuery } from "./search";

describe("texto y búsqueda", () => {
  it("normaliza tildes y genera slugs", () => {
    expect(normalize("Camisetas Básicas ÑANDÚ")).toBe("camisetas basicas nandu");
    expect(slugify("Chaqueta  Técnica / Negra")).toBe("chaqueta-tecnica-negra");
  });

  it("expande sinónimos en español", () => {
    const groups = expandQuery("buzo negro");
    expect(groups).toHaveLength(2);
    expect(groups[0].length).toBeGreaterThan(1);
  });

  it("formatea pesos colombianos sin decimales", () => {
    expect(formatCop(129900)).toMatch(/129\.900/);
    expect(discountPercent(80000, 100000)).toBe(20);
    expect(discountPercent(80000, null)).toBe(0);
  });
});
