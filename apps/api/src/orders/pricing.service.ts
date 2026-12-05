import { Inject, Injectable } from "@nestjs/common";
import type { Coupon, ShippingMethod } from "@prisma/client";
import { CONFIG, type AppConfig } from "../config";
import { PrismaService } from "../prisma/prisma.service";
import { normalize } from "../common/text";
import type { CartItemDto } from "./dto";

export type ShippingOption = { method: ShippingMethod; label: string; description: string; cost: number; available: boolean };

export type QuoteLine = {
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  brand: string;
  image: string | null;
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  unitPrice: number;
  compareAtPrice: number | null;
  quantity: number;
  /** Unidades disponibles ahora mismo. */
  stock: number;
  total: number;
  issue?: "unavailable" | "insufficient_stock";
};

export type Quote = {
  lines: QuoteLine[];
  itemCount: number;
  subtotal: number;
  /** Ahorro frente a precios anteriores (informativo). */
  savings: number;
  coupon: { code: string; valid: boolean; discount: number; message: string } | null;
  discount: number;
  shippingOptions: ShippingOption[];
  shippingMethod: ShippingMethod;
  shipping: number;
  total: number;
  freeShippingFrom: number;
  /** Lo que falta para envío gratis (0 si ya aplica). */
  missingForFreeShipping: number;
};

/**
 * Calcula precios en el servidor a partir de los ids de variante. El navegador
 * nunca decide el precio, el descuento ni el envío.
 */
@Injectable()
export class PricingService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  async quote(items: CartItemDto[], opts: { couponCode?: string; shippingMethod?: ShippingMethod; city?: string } = {}): Promise<Quote> {
    // Agrupa la misma variante repetida.
    const qty = new Map<string, number>();
    for (const i of items) qty.set(i.variantId, Math.min(20, (qty.get(i.variantId) ?? 0) + i.quantity));
    const variants = await this.prisma.productVariant.findMany({
      where: { id: { in: [...qty.keys()] } },
      include: { product: { include: { brand: { select: { name: true } }, images: { orderBy: { position: "asc" }, take: 1 } } } },
    });
    const byId = new Map(variants.map((v) => [v.id, v]));
    const lines: QuoteLine[] = [];
    for (const [variantId, quantity] of qty) {
      const v = byId.get(variantId);
      if (!v) continue; // variante eliminada: el carrito la descarta
      const p = v.product;
      const image = p.images.find((i) => i.color === v.color) ?? p.images[0];
      const issue = p.status !== "ACTIVE" || v.stock <= 0 ? "unavailable" : v.stock < quantity ? "insufficient_stock" : undefined;
      lines.push({
        variantId,
        productId: p.id,
        slug: p.slug,
        name: p.name,
        brand: p.brand.name,
        image: image?.url ?? null,
        sku: v.sku,
        size: v.size,
        color: v.color,
        colorHex: v.colorHex,
        unitPrice: p.price,
        compareAtPrice: p.compareAtPrice,
        quantity,
        stock: Math.max(0, v.stock),
        total: p.price * quantity,
        issue,
      });
    }
    const billable = lines.filter((l) => l.issue !== "unavailable");
    const subtotal = billable.reduce((n, l) => n + l.total, 0);
    const savings = billable.reduce((n, l) => n + (l.compareAtPrice && l.compareAtPrice > l.unitPrice ? (l.compareAtPrice - l.unitPrice) * l.quantity : 0), 0);

    let coupon: Quote["coupon"] = null;
    let discount = 0;
    if (opts.couponCode) {
      const c = await this.prisma.coupon.findUnique({ where: { code: opts.couponCode } });
      const check = this.checkCoupon(c, subtotal);
      discount = check.valid ? check.discount : 0;
      coupon = { code: opts.couponCode, ...check };
    }
    const afterDiscount = subtotal - discount;
    const shippingOptions = this.shippingOptions(afterDiscount, opts.city);
    const wanted = shippingOptions.find((o) => o.method === opts.shippingMethod && o.available);
    const chosen = wanted ?? shippingOptions[0];
    const shipping = billable.length ? chosen.cost : 0;
    return {
      lines,
      itemCount: billable.reduce((n, l) => n + l.quantity, 0),
      subtotal,
      savings,
      coupon,
      discount,
      shippingOptions,
      shippingMethod: chosen.method,
      shipping,
      total: afterDiscount + shipping,
      freeShippingFrom: this.cfg.shipping.freeFrom,
      missingForFreeShipping: Math.max(0, this.cfg.shipping.freeFrom - afterDiscount),
    };
  }

  checkCoupon(c: Coupon | null, subtotal: number, now = new Date()): { valid: boolean; discount: number; message: string } {
    const no = (message: string) => ({ valid: false, discount: 0, message });
    if (!c || !c.active) return no("El cupón no existe o no está activo");
    if (c.startsAt && c.startsAt > now) return no("El cupón todavía no está vigente");
    if (c.endsAt && c.endsAt < now) return no("El cupón ya venció");
    if (c.maxUses !== null && c.usedCount >= c.maxUses) return no("El cupón ya alcanzó su límite de usos");
    if (subtotal < c.minSubtotal) return no(`El cupón aplica para compras desde ${new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(c.minSubtotal)}`);
    const discount = c.type === "PERCENT" ? Math.round((subtotal * c.value) / 100) : Math.min(c.value, subtotal);
    return { valid: true, discount, message: c.type === "PERCENT" ? `${c.value}% de descuento aplicado` : "Descuento aplicado" };
  }

  shippingOptions(subtotalAfterDiscount: number, city?: string): ShippingOption[] {
    const s = this.cfg.shipping;
    const free = subtotalAfterDiscount >= s.freeFrom;
    const cityKey = city ? normalize(city) : "";
    const expressOk = !cityKey || s.expressCities.some((c) => cityKey.includes(c));
    const options: ShippingOption[] = [
      { method: "STANDARD", label: "Envío estándar", description: "3 a 5 días hábiles a todo el país", cost: free ? 0 : s.standard, available: true },
      { method: "EXPRESS", label: "Envío express", description: "1 a 2 días hábiles en ciudades principales", cost: s.express, available: expressOk },
    ];
    if (s.pickupEnabled) options.push({ method: "PICKUP", label: "Recoger en tienda", description: s.pickupAddress, cost: 0, available: true });
    return options;
  }
}
