import { createHash } from "crypto";
import { MercadoPagoProvider } from "./mercadopago.provider";
import { PayuProvider } from "./payu.provider";
import { WompiProvider } from "./wompi.provider";

describe("firmas de pasarelas", () => {
  it("Wompi: SHA256(referencia + centavos + moneda + secreto)", () => {
    const expected = createHash("sha256").update("REF-1" + "15000000" + "COP" + "secreto").digest("hex");
    expect(WompiProvider.integritySignature("REF-1", 15_000_000, "COP", "secreto")).toBe(expected);
  });

  it("PayU: new_value con un decimal si el segundo es cero", () => {
    expect(PayuProvider.confirmationValue("150.00")).toBe("150.0");
    expect(PayuProvider.confirmationValue("150.26")).toBe("150.26");
    expect(PayuProvider.confirmationValue("150.10")).toBe("150.1");
    expect(PayuProvider.confirmationValue("129900")).toBe("129900.0");
  });

  it("Mercado Pago: plantilla del manifiesto", () => {
    expect(MercadoPagoProvider.manifest("123", "req", "99")).toBe("id:123;request-id:req;ts:99;");
  });
});
