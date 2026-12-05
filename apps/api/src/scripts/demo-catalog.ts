/**
 * CATÁLOGO DE DEMOSTRACIÓN
 * ------------------------
 * Productos, marcas y precios ficticios para mostrar la tienda funcionando.
 * Todos se crean con isDemo=true y SKU con prefijo DEMO-. Fotografías de
 * Unsplash (licencia Unsplash: uso comercial gratuito, sin atribución
 * obligatoria). Para pasar a catálogo real: `npm run seed -- --remove-demo`
 * y crea los productos desde /admin/productos.
 */

/** Fotos verificadas, en el mismo orden en que se revisaron. */
const A = [
  "1521572163474-6864f9cf17ab", "1503341504253-dff4815485f1", "1576566588028-4147f3842f27", "1542272604-787c3835535d", "1551028719-00167b16eac5",
  "1556821840-3a63f95609a7", "1549298916-b41d501d3772", "1542291026-7eec264c27ff", "1523381210434-271e8be1f52b", "1490481651871-ab68de25d43d",
  "1445205170230-053b83016050", "1483985988355-763728e1935b", "1515886657613-9f3515b0c78f", "1529139574466-a303027c1d8b", "1509631179647-0177331693ae",
  "1496747611176-843222e1e57c", "1539109136881-3be0616acf4b", "1594633312681-425c7b97ccd1", "1617137968427-85924c800a22", "1602810318383-e386cc2a3ccf",
  "1596755094514-f87e34085b2c", "1624378439575-d8705ad7ae80", "1473966968600-fa801b869a1a", "1591047139829-d91aecb6caea", "1544022613-e87ca75a784a",
  "1620799140408-edc6dcb6d633", "1618354691373-d851c5c3a990", "1583743814966-8936f5b7be1a", "1586790170083-2f9ceadc732d", "1553062407-98eeb64c6a62",
  "1548036328-c9fa89d128fa", "1584917865442-de89df76afd3", "1523275335684-37898b6baf30", "1511499767150-a48a237f0083", "1572635196237-14b3f281503f",
  "1606107557195-0e29a4b5b4aa", "1595950653106-6c9ebd614d3a", "1460353581641-37baddab0fa2", "1525966222134-fcfa99b8ae77", "1614252235316-8c857d38b5f4",
  "1434389677669-e08b4cac3105", "1485968579580-b6d095142e6e", "1520975954732-35dd22299614", "1507679799987-c73779587ccf", "1489987707025-afc232f7ea0f",
  "1516762689617-e1cffcef479d", "1558769132-cb1aea458c5e", "1562157873-818bc0726f68", "1578587018452-892bacefd3f2", "1604176354204-9268737828e4",
  "1598033129183-c4f50c736f10", "1611312449408-fcece27cdbb7", "1576871337632-b9aef4c17ab9", "1617127365659-c47fa864d8bc", "1622445275463-afa2ab738c34",
  "1600185365926-3a2ce3cdb9eb", "1608256246200-53e635b5b65f", "1606760227091-3dd870d97f1d", "1591195853828-11db59a44f6b", "1594938298603-c8148c4dae35",
  "1560243563-062bfc001d68", "1612423284934-2850a4ea6b0f", "1593030761757-71fae45fa0e7", "1525507119028-ed4c629a60a3", "1584370848010-d7fe6bc767ec",
  "1601925260368-ae2f83cf8b7f", "1608234808654-2a8875faa7fd", "1617114919297-3c8ddb01f599", "1612336307429-8a898d10e223", "1591369822096-ffd140ec948f",
];
const B = [
  "1600269452121-4f2416e55c28", "1560769629-975ec94e6a86", "1491553895911-0055eca6402d", "1515955656352-a1fa3ffcd111", "1597045566677-8cf032ed6634",
  "1543163521-1bf539c55dd2", "1595341888016-a392ef81b7de", "1556906781-9a412961c28c", "1578681994506-b8f463449011", "1509942774463-acf339cf87d5",
  "1564557287817-3785e38ec1f5", "1611312449412-6cefac5dc3e4", "1572495641004-28421ae52e52", "1485462537746-965f33f7f6a7", "1475180098004-ca77a66827be",
  "1554412933-514a83d2f3c8", "1581044777550-4cfa60707c03", "1495385794356-15371f348c31", "1551489186-cf8726f514f8", "1525450824786-227cbef70703",
  "1564584217132-2271feaeb3c5", "1524592094714-0f0654e20314", "1588850561407-ed78c282e89b", "1521369909029-2afed882baee",
];
const a = (i: number) => A[i];
const b = (i: number) => B[i];

export const photo = (id: string, opts = "fit=crop&w=1200&h=1500") => `https://images.unsplash.com/photo-${id}?auto=format&q=80&${opts}`;

/** Galería: toma principal + detalles recortados de la misma fotografía. */
function gallery(ids: string[]) {
  const [main, ...rest] = ids;
  const shots = [photo(main), ...rest.map((id) => photo(id))];
  shots.push(photo(main, "fit=crop&w=1200&h=1500&crop=focalpoint&fp-x=0.5&fp-y=0.42&fp-z=1.7"));
  if (shots.length < 4) shots.push(photo(main, "fit=crop&w=1200&h=1500&crop=focalpoint&fp-x=0.5&fp-y=0.7&fp-z=1.5"));
  return shots;
}

export const IMAGES = {
  hero: photo(a(10), "fit=crop&w=2400&h=1350"),
  heroAlt: photo(a(16), "fit=crop&w=2400&h=1350"),
  editorialWomen: photo(a(41), "fit=crop&w=1600&h=2000"),
  editorialMen: photo(a(18), "fit=crop&w=1600&h=2000"),
  editorialStreet: photo(b(12), "fit=crop&w=1600&h=2000"),
  store: photo(a(61), "fit=crop&w=2000&h=1200"),
};

export const CATEGORIES = [
  { slug: "camisetas", name: "Camisetas", description: "Algodón pima, pesos pesados y cortes oversize.", image: photo(a(44), "fit=crop&w=900&h=1200") },
  { slug: "camisas", name: "Camisas", description: "Oxford, denim y franela para cada ocasión.", image: photo(a(19), "fit=crop&w=900&h=1200") },
  { slug: "pantalones", name: "Pantalones", description: "Chinos, sastres y joggers de líneas limpias.", image: photo(a(22), "fit=crop&w=900&h=1200") },
  { slug: "jeans", name: "Jeans", description: "Denim colombiano de alta densidad.", image: photo(a(60), "fit=crop&w=900&h=1200") },
  { slug: "chaquetas", name: "Chaquetas", description: "Cuero, denim, bombers y abrigos.", image: photo(a(4), "fit=crop&w=900&h=1200") },
  { slug: "sudaderas", name: "Sudaderas", description: "Hoodies, buzos y tejidos de punto.", image: photo(b(12), "fit=crop&w=900&h=1200") },
  { slug: "calzado", name: "Calzado", description: "Tenis, botas y zapatos en cuero.", image: photo(b(1), "fit=crop&w=900&h=1200") },
  { slug: "accesorios", name: "Accesorios", description: "Bolsos, gafas, relojes y gorras.", image: photo(a(33), "fit=crop&w=900&h=1200") },
];

export const BRANDS = [
  { slug: "nova-atelier", name: "NOVA Atelier", description: "Línea principal de la casa: básicos premium y sastrería contemporánea." },
  { slug: "andes-denim", name: "Andes Denim Co.", description: "Denim de alta densidad confeccionado en Medellín." },
  { slug: "linea-norte", name: "Línea Norte", description: "Prendas técnicas y urbanas para el día a día." },
  { slug: "kora-studio", name: "Kora Studio", description: "Moda femenina de autor con tejidos naturales." },
  { slug: "selva-leather", name: "Selva Leather", description: "Marroquinería y calzado en cuero curtido al vegetal." },
  { slug: "orbita", name: "Órbita", description: "Accesorios de diseño minimalista." },
];

export const COLLECTIONS = [
  { slug: "monocromo", name: "Monocromo", description: "Negro, blanco y gris: piezas que combinan entre sí.", image: photo(a(42), "fit=crop&w=1600&h=2000"), featured: true, sortOrder: 1 },
  { slug: "urbano-tecnico", name: "Urbano Técnico", description: "Capas funcionales para la ciudad.", image: photo(b(12), "fit=crop&w=1600&h=2000"), featured: true, sortOrder: 2 },
  { slug: "sastreria-moderna", name: "Sastrería Moderna", description: "Blazers y pantalones de corte preciso.", image: photo(a(53), "fit=crop&w=1600&h=2000"), featured: true, sortOrder: 3 },
  { slug: "denim-lab", name: "Denim Lab", description: "Índigos, lavados y siluetas clásicas.", image: photo(a(67), "fit=crop&w=1600&h=2000"), featured: false, sortOrder: 4 },
];

const C = {
  negro: ["Negro", "#111111"],
  blanco: ["Blanco", "#f5f5f4"],
  gris: ["Gris jaspe", "#9ca3af"],
  grafito: ["Grafito", "#3f3f46"],
  arena: ["Arena", "#d6c6a8"],
  salvia: ["Verde salvia", "#7d8f7a"],
  oliva: ["Oliva", "#5b5e3a"],
  indigo: ["Índigo", "#27355a"],
  azulMedio: ["Azul medio", "#4f6d96"],
  azulClaro: ["Azul claro", "#9bb4d4"],
  navy: ["Azul noche", "#1f2a44"],
  cafe: ["Café", "#6b4226"],
  camel: ["Camel", "#b98b5a"],
  cobre: ["Cobre", "#b87333"],
  rojo: ["Rojo", "#b91c1c"],
  rosa: ["Rosa empolvado", "#e8b4b0"],
  naranja: ["Naranja", "#f97316"],
  crudo: ["Crudo", "#efe6d6"],
  vinotinto: ["Vinotinto", "#5c1a2b"],
  plata: ["Plata", "#c0c0c0"],
  khaki: ["Khaki", "#c3b091"],
} as const;
type ColorKey = keyof typeof C;

const TOP = ["XS", "S", "M", "L", "XL"];
const TOP_M = ["S", "M", "L", "XL", "XXL"];
const WAIST = ["28", "30", "32", "34", "36"];
const WAIST_W = ["6", "8", "10", "12", "14"];
const SHOES_M = ["38", "39", "40", "41", "42", "43"];
const SHOES_W = ["35", "36", "37", "38", "39"];
const ONE = ["ÚNICA"];

export type DemoProduct = {
  slug: string;
  name: string;
  brand: string;
  category: string;
  collection?: string;
  gender: "HOMBRE" | "MUJER" | "UNISEX";
  price: number;
  compareAtPrice?: number;
  isNew?: boolean;
  isFeatured?: boolean;
  soldCount: number;
  description: string;
  details: string[];
  images: string[];
  colors: ColorKey[];
  sizes: string[];
};

const P = (p: Omit<DemoProduct, "images"> & { photos: string[] }): DemoProduct => {
  const { photos, ...rest } = p;
  return { ...rest, images: gallery(photos) };
};

export const PRODUCTS: DemoProduct[] = [
  // ----------------------------------------------------------- camisetas
  P({ slug: "camiseta-essential-pima", name: "Camiseta Essential Pima", brand: "nova-atelier", category: "camisetas", collection: "monocromo", gender: "HOMBRE", price: 79900, isFeatured: true, soldCount: 412,
    description: "La base de cualquier armario. Algodón pima peruano de fibra larga, tacto sedoso y cuello que no se deforma con los lavados.",
    details: ["100% algodón pima, 180 g/m²", "Corte regular", "Cuello redondo reforzado con rib", "Lavar a máquina en frío"], photos: [a(0), a(28)], colors: ["blanco", "negro", "gris"], sizes: TOP_M }),
  P({ slug: "camiseta-oversize-studio", name: "Camiseta Oversize Studio", brand: "linea-norte", category: "camisetas", collection: "urbano-tecnico", gender: "UNISEX", price: 89900, isNew: true, soldCount: 156,
    description: "Silueta amplia con hombro caído y largo extendido. Algodón peinado de peso medio para una caída estructurada.",
    details: ["100% algodón peinado, 220 g/m²", "Fit oversize: pide tu talla habitual", "Hombro caído", "Hecha en Colombia"], photos: [a(54), a(26)], colors: ["blanco", "negro", "arena"], sizes: TOP }),
  P({ slug: "camiseta-grafica-signal", name: "Camiseta Gráfica Signal", brand: "linea-norte", category: "camisetas", gender: "UNISEX", price: 69900, compareAtPrice: 99900, soldCount: 233,
    description: "Estampado frontal en tinta a base de agua, suave al tacto y resistente al lavado. Edición limitada.",
    details: ["100% algodón", "Estampado serigráfico base agua", "Corte relajado", "Lavar al revés"], photos: [a(1), a(27)], colors: ["negro"], sizes: TOP }),
  P({ slug: "camiseta-heavyweight-salvia", name: "Camiseta Heavyweight", brand: "nova-atelier", category: "camisetas", gender: "UNISEX", price: 84900, soldCount: 98,
    description: "Algodón de alto gramaje con acabado lavado en prenda. Cuello ancho y costuras dobles para mayor durabilidad.",
    details: ["100% algodón, 260 g/m²", "Lavado en prenda: no encoge", "Costura doble en mangas y ruedo"], photos: [a(8), a(47)], colors: ["salvia", "negro", "crudo"], sizes: TOP }),
  P({ slug: "camiseta-vintage-wash-mujer", name: "Camiseta Vintage Wash", brand: "kora-studio", category: "camisetas", gender: "MUJER", price: 64900, isNew: true, soldCount: 61,
    description: "Corte recto y ligeramente corto, con lavado vintage que le da un color único a cada pieza.",
    details: ["100% algodón", "Corte recto semi-crop", "Lavado enzimático"], photos: [b(20), a(44)], colors: ["azulClaro", "blanco"], sizes: TOP }),
  // ------------------------------------------------------------- camisas
  P({ slug: "camisa-oxford-slim", name: "Camisa Oxford Slim", brand: "nova-atelier", category: "camisas", collection: "sastreria-moderna", gender: "HOMBRE", price: 149900, soldCount: 187,
    description: "Tejido oxford de algodón con cuello button-down. Entallada sin apretar: funciona con traje o con jean.",
    details: ["100% algodón oxford", "Corte slim", "Botones de nácar sintético", "Planchado fácil"], photos: [a(50), a(19)], colors: ["blanco", "azulClaro"], sizes: TOP_M }),
  P({ slug: "camisa-denim-chambray", name: "Camisa Denim Chambray", brand: "andes-denim", category: "camisas", collection: "denim-lab", gender: "UNISEX", price: 159900, compareAtPrice: 189900, soldCount: 144,
    description: "Chambray liviano con microestampado y bolsillo de parche. Fresca para clima cálido y perfecta en capas.",
    details: ["100% algodón chambray", "Bolsillo de parche", "Puños con dos botones"], photos: [a(20), a(62)], colors: ["azulMedio"], sizes: TOP }),
  P({ slug: "camisa-franela-cuadros", name: "Camisa Franela Cuadros", brand: "linea-norte", category: "camisas", gender: "HOMBRE", price: 139900, soldCount: 301, isFeatured: true,
    description: "Franela cepillada por ambas caras, cálida y suave. Para usar abierta sobre una camiseta o cerrada con chaqueta.",
    details: ["100% algodón franela", "Cepillado doble cara", "Corte regular"], photos: [b(11)], colors: ["grafito", "vinotinto"], sizes: TOP_M }),
  // ---------------------------------------------------------- pantalones
  P({ slug: "pantalon-chino-tapered", name: "Pantalón Chino Tapered", brand: "nova-atelier", category: "pantalones", gender: "HOMBRE", price: 169900, soldCount: 265,
    description: "Chino de algodón con un toque de elastano, cintura media y bota que se estrecha hacia el tobillo.",
    details: ["98% algodón, 2% elastano", "Corte tapered", "Bolsillos traseros con ojal"], photos: [a(22)], colors: ["khaki", "navy", "negro"], sizes: WAIST }),
  P({ slug: "pantalon-sastre-negro", name: "Pantalón Sastre", brand: "nova-atelier", category: "pantalones", collection: "monocromo", gender: "UNISEX", price: 189900, soldCount: 122,
    description: "Pantalón de vestir con pinza frontal y caída recta. Tejido con memoria que se recupera de las arrugas.",
    details: ["Poliéster reciclado y viscosa", "Pinza frontal", "Pretina con botón interno"], photos: [a(21)], colors: ["negro", "grafito"], sizes: WAIST }),
  P({ slug: "pantalon-wide-leg-rayas", name: "Pantalón Wide Leg Rayas", brand: "kora-studio", category: "pantalones", gender: "MUJER", price: 179900, isNew: true, soldCount: 74,
    description: "Tiro alto y pierna amplia con rayas verticales que estilizan la figura. Fluido y fresco.",
    details: ["Viscosa", "Tiro alto", "Cierre lateral invisible"], photos: [a(14)], colors: ["negro"], sizes: WAIST_W }),
  P({ slug: "jogger-satin-rosa", name: "Jogger Satinado", brand: "kora-studio", category: "pantalones", gender: "MUJER", price: 129900, compareAtPrice: 159900, soldCount: 89,
    description: "Jogger de satín con pretina elástica y puño en tobillo. Cómodo como sudadera, elegante como pantalón.",
    details: ["Satín de poliéster", "Pretina elástica con cordón", "Bolsillos laterales"], photos: [a(17)], colors: ["rosa", "negro"], sizes: TOP }),
  // --------------------------------------------------------------- jeans
  P({ slug: "jean-straight-indigo", name: "Jean Straight Índigo", brand: "andes-denim", category: "jeans", collection: "denim-lab", gender: "HOMBRE", price: 199900, soldCount: 356, isFeatured: true,
    description: "Denim rígido de 13 oz con pierna recta clásica. Se amolda a tu cuerpo con el uso.",
    details: ["100% algodón, 13 oz", "Corte straight", "Remaches de cobre", "Confeccionado en Medellín"], photos: [a(3), a(49)], colors: ["indigo", "negro"], sizes: WAIST }),
  P({ slug: "jean-skinny-tiro-alto", name: "Jean Skinny Tiro Alto", brand: "andes-denim", category: "jeans", collection: "denim-lab", gender: "MUJER", price: 189900, soldCount: 298,
    description: "Denim con elastano de alta recuperación: moldea sin perder forma durante el día.",
    details: ["92% algodón, 6% poliéster, 2% elastano", "Tiro alto", "Efecto levanta cola"], photos: [a(64)], colors: ["azulClaro", "indigo"], sizes: WAIST_W }),
  P({ slug: "jean-slim-azul-medio", name: "Jean Slim Azul Medio", brand: "andes-denim", category: "jeans", gender: "HOMBRE", price: 209900, isNew: true, soldCount: 112,
    description: "Slim con lavado medio y desgaste sutil en muslos. Elasticidad justa para moverte con libertad.",
    details: ["98% algodón, 2% elastano", "Corte slim", "Lavado a la piedra"], photos: [a(67), a(60)], colors: ["azulMedio"], sizes: WAIST }),
  P({ slug: "short-denim-destroyed", name: "Short Denim Destroyed", brand: "andes-denim", category: "jeans", gender: "MUJER", price: 119900, compareAtPrice: 149900, soldCount: 143,
    description: "Short de tiro alto con roturas hechas a mano y ruedo deshilachado. Ideal para la costa.",
    details: ["100% algodón", "Tiro alto", "Roturas hechas a mano"], photos: [a(58)], colors: ["azulClaro"], sizes: WAIST_W }),
  // ----------------------------------------------------------- chaquetas
  P({ slug: "chaqueta-biker-cuero", name: "Chaqueta Biker en Cuero", brand: "selva-leather", category: "chaquetas", collection: "monocromo", gender: "UNISEX", price: 649900, soldCount: 88, isFeatured: true,
    description: "Cuero ovino curtido en Colombia, cremalleras metálicas y forro acolchado. Una pieza para toda la vida.",
    details: ["100% cuero ovino", "Forro 100% viscosa", "Herrajes metálicos en níquel", "Limpieza especializada"], photos: [a(4), a(42)], colors: ["negro"], sizes: TOP }),
  P({ slug: "bomber-cobre-satinada", name: "Bomber Satinada", brand: "linea-norte", category: "chaquetas", collection: "urbano-tecnico", gender: "HOMBRE", price: 289900, isNew: true, soldCount: 47,
    description: "Bomber de nylon satinado con relleno liviano, puños de rib y bolsillo utilitario en la manga.",
    details: ["Exterior 100% nylon", "Relleno liviano", "Bolsillo en manga con cremallera"], photos: [a(23)], colors: ["cobre", "negro"], sizes: TOP_M }),
  P({ slug: "chaqueta-denim-trucker", name: "Chaqueta Denim Trucker", brand: "andes-denim", category: "chaquetas", collection: "denim-lab", gender: "UNISEX", price: 259900, soldCount: 176,
    description: "La trucker clásica con cuello en pana y botones metálicos grabados. Se ve mejor con cada lavada.",
    details: ["100% algodón, 12 oz", "Cuello en pana", "Botones metálicos"], photos: [a(51)], colors: ["indigo"], sizes: TOP }),
  P({ slug: "chaqueta-utilitaria-oliva", name: "Chaqueta Utilitaria", brand: "kora-studio", category: "chaquetas", collection: "urbano-tecnico", gender: "MUJER", price: 319900, soldCount: 66,
    description: "Sarga de algodón con cuatro bolsillos frontales y cordón ajustable en cintura.",
    details: ["100% algodón sarga", "Cordón en cintura", "Cuatro bolsillos"], photos: [a(24)], colors: ["oliva", "arena"], sizes: TOP }),
  P({ slug: "abrigo-largo-rosa", name: "Abrigo Largo", brand: "kora-studio", category: "chaquetas", gender: "MUJER", price: 429900, compareAtPrice: 529900, soldCount: 39,
    description: "Abrigo de paño con mezcla de lana, solapa amplia y cinturón desmontable. Para Bogotá y los viajes.",
    details: ["60% lana, 40% poliéster", "Forro completo", "Cinturón desmontable"], photos: [b(13)], colors: ["rosa", "camel"], sizes: TOP }),
  P({ slug: "abrigo-negro-botones", name: "Abrigo Estructurado", brand: "kora-studio", category: "chaquetas", collection: "monocromo", gender: "MUJER", price: 499900, soldCount: 28,
    description: "Silueta recta y estructurada con botonadura frontal. Un abrigo de líneas puras para la noche.",
    details: ["Paño de lana mezclada", "Botones forrados", "Forro de satín"], photos: [b(15)], colors: ["negro"], sizes: TOP }),
  P({ slug: "blazer-cuadros-gales", name: "Blazer Príncipe de Gales", brand: "kora-studio", category: "chaquetas", collection: "sastreria-moderna", gender: "MUJER", price: 349900, soldCount: 95, isFeatured: true,
    description: "Blazer oversize con estampado príncipe de Gales y hombreras suaves. Viste un jean o un vestido.",
    details: ["Poliéster y viscosa", "Corte oversize", "Hombreras suaves", "Un botón"], photos: [a(66), b(19)], colors: ["gris"], sizes: TOP }),
  P({ slug: "blazer-negro-slim", name: "Blazer Slim", brand: "nova-atelier", category: "chaquetas", collection: "sastreria-moderna", gender: "HOMBRE", price: 399900, soldCount: 131,
    description: "Sastrería contemporánea: hombro natural, solapa de muesca y largo corto. De la oficina a la noche.",
    details: ["Lana fría con elastano", "Corte slim", "Forro parcial", "Dos botones"], photos: [a(53), a(43)], colors: ["negro", "navy"], sizes: TOP_M }),
  // ----------------------------------------------------------- sudaderas
  P({ slug: "hoodie-essential-gris", name: "Hoodie Essential", brand: "linea-norte", category: "sudaderas", collection: "urbano-tecnico", gender: "UNISEX", price: 159900, soldCount: 389, isFeatured: true,
    description: "Felpa perchada por dentro, capucha de doble capa y bolsillo canguro. El hoodie que no te vas a querer quitar.",
    details: ["80% algodón, 20% poliéster", "Felpa perchada 330 g/m²", "Capucha doble capa"], photos: [a(5), b(12)], colors: ["gris", "negro"], sizes: TOP }),
  P({ slug: "hoodie-arena", name: "Hoodie Relaxed", brand: "nova-atelier", category: "sudaderas", gender: "UNISEX", price: 169900, isNew: true, soldCount: 72,
    description: "Corte relajado con hombro caído y tono arena teñido en prenda.",
    details: ["100% algodón French terry", "Teñido en prenda", "Fit relajado"], photos: [b(10)], colors: ["arena"], sizes: TOP }),
  P({ slug: "buzo-crewneck-blanco", name: "Buzo Crewneck", brand: "nova-atelier", category: "sudaderas", collection: "monocromo", gender: "UNISEX", price: 139900, soldCount: 205,
    description: "Buzo cuello redondo de felpa suave. Limpio, sin logos, fácil de combinar.",
    details: ["80% algodón, 20% poliéster", "Rib en puños y ruedo"], photos: [a(25)], colors: ["blanco", "gris", "negro"], sizes: TOP }),
  P({ slug: "sweater-tejido-naranja", name: "Sweater Tejido", brand: "kora-studio", category: "sudaderas", gender: "MUJER", price: 149900, compareAtPrice: 179900, soldCount: 117,
    description: "Tejido de punto grueso con cuello redondo y mangas amplias. Color que levanta cualquier look.",
    details: ["Acrílico y algodón", "Punto grueso", "Corte relajado"], photos: [a(48)], colors: ["naranja", "crudo"], sizes: TOP }),
  P({ slug: "sudadera-tecnica-negra", name: "Sudadera Técnica", brand: "linea-norte", category: "sudaderas", collection: "urbano-tecnico", gender: "HOMBRE", price: 179900, soldCount: 83,
    description: "Tejido técnico que repele el agua ligera, con cuello alto y estampado reflectivo discreto.",
    details: ["Poliéster técnico repelente", "Detalle reflectivo", "Cuello alto"], photos: [b(8)], colors: ["negro"], sizes: TOP_M }),
  P({ slug: "poncho-tejido-crudo", name: "Poncho Tejido", brand: "kora-studio", category: "sudaderas", gender: "MUJER", price: 189900, soldCount: 34,
    description: "Tejido a mano por artesanas de Boyacá con flecos en el ruedo. Pieza única para clima frío.",
    details: ["Lana y algodón", "Tejido artesanal", "Talla única"], photos: [a(40)], colors: ["crudo"], sizes: ONE }),
  // ------------------------------------------------------------- calzado
  P({ slug: "tenis-urban-runner", name: "Tenis Urban Runner", brand: "linea-norte", category: "calzado", collection: "urbano-tecnico", gender: "UNISEX", price: 329900, soldCount: 211, isFeatured: true,
    description: "Suela de espuma de alto rebote y capellada en malla técnica. Para caminar la ciudad todo el día.",
    details: ["Capellada en malla y sintético", "Suela EVA de alto rebote", "Plantilla removible"], photos: [b(1)], colors: ["blanco", "negro"], sizes: SHOES_M }),
  P({ slug: "tenis-knit-gris", name: "Tenis Knit", brand: "linea-norte", category: "calzado", gender: "HOMBRE", price: 289900, compareAtPrice: 349900, soldCount: 154,
    description: "Tejido knit de una sola pieza que se adapta al pie, ultraliviano y transpirable.",
    details: ["Capellada knit", "Peso: 260 g", "Suela de caucho"], photos: [b(2)], colors: ["grafito"], sizes: SHOES_M }),
  P({ slug: "botas-cuero-cafe", name: "Botas en Cuero", brand: "selva-leather", category: "calzado", gender: "HOMBRE", price: 459900, soldCount: 92,
    description: "Botas de cordones en cuero engrasado, suela de caucho cosida y plantilla acolchada.",
    details: ["Cuero vacuno engrasado", "Suela cosida tipo Goodyear", "Hechas en Bogotá"], photos: [a(56)], colors: ["cafe"], sizes: SHOES_M }),
  P({ slug: "zapatos-derby-cuero", name: "Zapatos Derby", brand: "selva-leather", category: "calzado", collection: "sastreria-moderna", gender: "HOMBRE", price: 389900, soldCount: 76,
    description: "Derby en cuero pulido con costuras visibles. Elegantes sin ser rígidos.",
    details: ["Cuero vacuno pulido", "Forro en cuero", "Suela de cuero con taco de caucho"], photos: [a(39)], colors: ["cafe", "negro"], sizes: SHOES_M }),
  P({ slug: "tacones-estampados", name: "Tacones Estampados", brand: "kora-studio", category: "calzado", gender: "MUJER", price: 279900, isNew: true, soldCount: 41,
    description: "Stiletto de punta fina con estampado floral. Tacón de 9 cm con plantilla acolchada.",
    details: ["Capellada textil estampada", "Tacón 9 cm", "Plantilla acolchada"], photos: [b(5)], colors: ["azulMedio"], sizes: SHOES_W }),
  // ---------------------------------------------------------- accesorios
  P({ slug: "morral-urbano", name: "Morral Urbano", brand: "linea-norte", category: "accesorios", collection: "urbano-tecnico", gender: "UNISEX", price: 219900, soldCount: 167,
    description: "Morral repelente al agua con compartimento acolchado para portátil de 15\" y bolsillo oculto.",
    details: ["Poliéster 600D repelente", "Compartimento para portátil 15\"", "Capacidad 22 L"], photos: [a(29)], colors: ["navy", "negro"], sizes: ONE }),
  P({ slug: "bolso-estructurado-rojo", name: "Bolso Estructurado", brand: "selva-leather", category: "accesorios", gender: "MUJER", price: 329900, isFeatured: true, soldCount: 58,
    description: "Bolso de mano en cuero con cierre metálico y correa desmontable. Estructura que no se deforma.",
    details: ["Cuero vacuno", "Correa desmontable", "Forro interior con bolsillo"], photos: [a(31)], colors: ["rojo", "negro"], sizes: ONE }),
  P({ slug: "gafas-sol-redondas", name: "Gafas de Sol Redondas", brand: "orbita", category: "accesorios", gender: "UNISEX", price: 149900, soldCount: 133,
    description: "Montura metálica liviana con lentes polarizados UV400. Incluye estuche rígido.",
    details: ["Lentes polarizados UV400", "Montura metálica", "Estuche incluido"], photos: [a(33)], colors: ["plata"], sizes: ONE }),
  P({ slug: "gafas-sol-classic", name: "Gafas de Sol Classic", brand: "orbita", category: "accesorios", collection: "monocromo", gender: "UNISEX", price: 139900, compareAtPrice: 169900, soldCount: 201,
    description: "Montura de acetato con silueta clásica y lentes oscuros de alta protección.",
    details: ["Acetato", "Protección UV400", "Bisagras metálicas"], photos: [a(34)], colors: ["negro"], sizes: ONE }),
  P({ slug: "reloj-minimal-cuero", name: "Reloj Minimal", brand: "orbita", category: "accesorios", gender: "UNISEX", price: 389900, soldCount: 64,
    description: "Esfera limpia de 40 mm, maquinaria japonesa y correa de cuero intercambiable.",
    details: ["Caja de acero 40 mm", "Maquinaria de cuarzo japonesa", "Resistente al agua 3 ATM"], photos: [b(21)], colors: ["cafe", "negro"], sizes: ONE }),
  P({ slug: "gorra-washed", name: "Gorra Washed", brand: "linea-norte", category: "accesorios", gender: "UNISEX", price: 79900, soldCount: 248,
    description: "Gorra de seis paneles en algodón lavado con cierre ajustable metálico.",
    details: ["100% algodón lavado", "Seis paneles", "Ajuste metálico"], photos: [b(23), b(22)], colors: ["grafito", "blanco"], sizes: ONE }),
  P({ slug: "gorro-tejido", name: "Gorro Tejido", brand: "nova-atelier", category: "accesorios", gender: "UNISEX", price: 59900, soldCount: 109,
    description: "Gorro de punto acanalado con doblez. Suave, abrigado y sin picazón.",
    details: ["Acrílico suave", "Punto acanalado", "Talla única"], photos: [a(52)], colors: ["negro", "rosa"], sizes: ONE }),
];

export const COLORS = C;

export const COUPONS = [
  { code: "BIENVENIDA10", description: "10% en tu primera compra", type: "PERCENT" as const, value: 10, minSubtotal: 100000 },
  { code: "ENVIOGRATIS", description: "$15.000 de descuento", type: "FIXED" as const, value: 15000, minSubtotal: 150000 },
];

export const REVIEW_SAMPLES = [
  { rating: 5, title: "Excelente calidad", body: "La tela es gruesa y se siente premium. La talla corresponde a la guía y el envío llegó en dos días.", name: "Laura M." },
  { rating: 5, title: "Me encantó", body: "Superó mis expectativas. El color es igual al de la foto y después de varios lavados sigue como nuevo.", name: "Andrés P." },
  { rating: 4, title: "Muy buena, talla un poco grande", body: "Buena calidad y terminaciones. Recomiendo pedir una talla menos si te gusta más ajustado.", name: "Camila R." },
  { rating: 4, title: "Buena compra", body: "Bonita y cómoda. El empaque llegó impecable. Le quito una estrella porque tardó un día más de lo prometido.", name: "Santiago G." },
  { rating: 5, title: "Volveré a comprar", body: "Atención rápida por WhatsApp y el producto es tal cual se ve. Ya es mi tienda favorita.", name: "Valentina T." },
  { rating: 3, title: "Bien, sin más", body: "Cumple, aunque esperaba un tejido un poco más grueso por el precio.", name: "Juan D." },
];
