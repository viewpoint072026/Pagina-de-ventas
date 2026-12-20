export type Gender = "HOMBRE" | "MUJER" | "UNISEX";

export type ProductCard = {
  id: string;
  slug: string;
  name: string;
  gender: Gender;
  brand: { name: string; slug: string };
  category: { name: string; slug: string };
  price: number;
  compareAtPrice: number | null;
  discountPercent: number;
  isNew: boolean;
  isFeatured: boolean;
  isDemo: boolean;
  ratingAvg: number;
  ratingCount: number;
  soldCount: number;
  images: { url: string; alt: string }[];
  colors: { name: string; hex: string }[];
  sizes: string[];
  inStock: boolean;
  lowStock: boolean;
};

export type Variant = { id: string; sku: string; size: string; color: string; colorHex: string; stock: number };

export type ProductDetail = Omit<ProductCard, "images"> & {
  description: string;
  details: string[];
  collection: { name: string; slug: string } | null;
  brand: { name: string; slug: string; description: string | null };
  images: { url: string; alt: string; color: string | null }[];
  variants: Variant[];
};

export type Paged<T> = { items: T[]; total: number; page: number; perPage: number; pages: number };

export type Facets = {
  categories: { slug: string; name: string; count: number }[];
  brands: { slug: string; name: string; count: number }[];
  sizes: string[];
  colors: { name: string; hex: string }[];
  price: { min: number; max: number };
};

export type Category = { slug: string; name: string; description: string | null; image: string | null; count: number };
export type Collection = { slug: string; name: string; description: string | null; image: string | null; featured?: boolean };
export type Brand = { slug: string; name: string; description: string | null };

export type Home = {
  featured: ProductCard[];
  newArrivals: ProductCard[];
  bestSellers: ProductCard[];
  onSale: ProductCard[];
  categories: Category[];
  collections: Collection[];
  brands: Brand[];
};

export type Review = { id: string; authorName: string; rating: number; title: string; body: string; verifiedPurchase: boolean; createdAt: string };

export type User = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: "CUSTOMER" | "ADMIN";
  marketingOptIn: boolean;
  createdAt: string;
};

export type ShippingMethod = "STANDARD" | "EXPRESS" | "PICKUP";
export type PaymentMethod = "WOMPI" | "MERCADOPAGO" | "PAYU" | "COD";
export type OrderStatus = "PENDING_PAYMENT" | "PAID" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED" | "REFUNDED";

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
  stock: number;
  total: number;
  issue?: "unavailable" | "insufficient_stock";
};

export type ShippingOption = { method: ShippingMethod; label: string; description: string; cost: number; available: boolean };

export type Quote = {
  lines: QuoteLine[];
  itemCount: number;
  subtotal: number;
  savings: number;
  coupon: { code: string; valid: boolean; discount: number; message: string } | null;
  discount: number;
  shippingOptions: ShippingOption[];
  shippingMethod: ShippingMethod;
  shipping: number;
  total: number;
  freeShippingFrom: number;
  missingForFreeShipping: number;
};

export type PaymentOption = { method: PaymentMethod; label: string; description: string; online: boolean; available: boolean; reason?: string };

export type PaymentAction =
  | { type: "redirect"; url: string }
  | { type: "form"; url: string; fields: Record<string, string> }
  | { type: "none" };

export type OrderItem = { id: string; productSlug: string; name: string; sku: string; size: string; color: string; image: string | null; unitPrice: number; quantity: number; total: number };

export type Order = {
  id: string;
  number: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  documentType: string | null;
  documentNumber: string | null;
  line1: string;
  line2: string | null;
  city: string;
  department: string;
  postalCode: string | null;
  notes: string | null;
  shippingMethod: ShippingMethod;
  shippingCost: number;
  subtotal: number;
  discount: number;
  total: number;
  couponCode: string | null;
  status: OrderStatus;
  statusLabel: string;
  paymentMethod: PaymentMethod;
  paymentLabel: string;
  shippingLabel: string;
  paymentStatus: "PENDING" | "APPROVED" | "DECLINED" | "VOIDED" | "ERROR" | "REFUNDED";
  paymentExpiresAt: string | null;
  trackingNumber: string | null;
  carrier: string | null;
  createdAt: string;
  items: OrderItem[];
  events: { type: string; status: OrderStatus | null; message: string | null; createdAt: string }[];
};

export type Address = {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  department: string;
  postalCode: string | null;
  notes: string | null;
  isDefault: boolean;
};
