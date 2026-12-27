/**
 * Contenido de demostración de Casa Leña («Cocina de fuego, café y barra»), en español e inglés.
 * Todo es ficticio: nombre, direcciones, platos, precios, equipo y reseñas. Se marca con `isDemo`
 * y se borra con `npm run seed -- --remove-demo`.
 */
import type { Allergen, DishTag, MealService } from "@prisma/client";

/** Fotos de Unsplash (licencia libre) desde su CDN, como en la tienda. */
const u = (id: string, w = 1200, h = 900) => `https://images.unsplash.com/photo-${id}?auto=format&q=80&fit=crop&w=${w}&h=${h}`;

export const PHOTOS = {
  coffee: u("1509042239860-f550ce710b93"),
  latte: u("1461023058943-07fcbe16d735"),
  coffeeCup: u("1495474472287-4d71bcdd2085"),
  coffeeBeans: u("1497935586351-b67a49e012bf"),
  bread: u("1509440159596-0249088772ff"),
  croissant: u("1555507036-ab1f4038808a"),
  pancakes: u("1567620905732-2d1ec7ab7445"),
  toast: u("1482049016688-2d3e1b311543"),
  eggs: u("1525351484163-7529414344d8"),
  frenchToast: u("1484723091739-30a097e8f929"),
  bowl: u("1546069901-ba9599a7e63c"),
  healthyBowl: u("1512621776951-a57141f2eefd"),
  foodBowl: u("1540189549336-e6e99c3679fe"),
  steak: u("1544025162-d76694265947"),
  steak2: u("1600891964092-4316c288032e"),
  plate: u("1504674900247-0877df9cc836"),
  plate2: u("1476224203421-9ac39bcb3327"),
  pasta: u("1473093295043-cdd812d0e601"),
  burger: u("1568901346375-23c9450c58cd"),
  burger2: u("1551782450-a2132b4ba21d"),
  pizza: u("1565299624946-b28f40a0ae38"),
  cake: u("1565958011703-44f9829ba187"),
  iceCream: u("1563805042-7684c019e1cb"),
  dessert: u("1488477181946-6428a0291777"),
  juice: u("1544145945-f90425340c7e"),
  cocktail: u("1514362545857-3bc16c4c7d1b"),
  cocktail2: u("1551538827-9c037cb4f32a"),
  wine: u("1510812431401-41d2bd2722f3"),
  dining: u("1414235077428-338989a2e8c0"),
  interior: u("1517248135467-4c7edcad34c4"),
  interior2: u("1559339352-11d035aa65de"),
  interior3: u("1555396273-367ea4eb4db5"),
};

export const SETTINGS = {
  name: "Casa Leña",
  tagline: "Cocina de fuego, café y barra",
  taglineEn: "Wood-fire kitchen, coffee and bar",
  description:
    "Un restaurante que vive todo el día: café de especialidad y pan del horno por la mañana, almuerzo rápido y bien hecho al mediodía y cocina de fuego con maridaje por la noche.",
  descriptionEn:
    "A restaurant that lives all day long: specialty coffee and fresh bread in the morning, a quick, well-made lunch at noon and wood-fire cooking with wine pairing at night.",
  cuisine: "Colombiana, Parrilla, Café",
  cuisineEn: "Colombian, Grill, Coffee",
  email: "hola@casalena.example.co",
  phone: "+57 601 555 0123",
  whatsapp: "573001234567",
  instagram: "https://www.instagram.com/",
  legalName: "CASA LEÑA S.A.S. (datos de demostración)",
  nit: "900.000.000-0",
};

type Shift = [day: number, open: string, close: string];
const everyDay = (days: number[], open: string, close: string): Shift[] => days.map((d) => [d, open, close]);

export const LOCATIONS = [
  {
    slug: "chapinero",
    name: "Casa Leña Chapinero",
    address: "Calle 00 #0-00 (dirección de demostración)",
    neighborhood: "Chapinero Alto",
    city: "Bogotá",
    department: "Bogotá D.C.",
    latitude: 4.6486,
    longitude: -74.0628,
    phone: "+57 601 555 0123",
    whatsapp: "573001234567",
    email: "chapinero@casalena.example.co",
    directions: "A dos cuadras de la carrera Séptima. Entrada por la terraza.",
    directionsEn: "Two blocks from Carrera Séptima. Entrance through the terrace.",
    parking: "Parqueadero aliado en la esquina, con 30 minutos gratis al consumir.",
    parkingEn: "Partner parking lot on the corner, 30 free minutes when you dine with us.",
    isMain: true,
    sortOrder: 0,
    // Lunes a jueves 07:00–22:00, viernes y sábado hasta las 23:00, domingo brunch 08:00–17:00.
    hours: [...everyDay([1, 2, 3, 4], "07:00", "22:00"), ...everyDay([5, 6], "07:00", "23:00"), [0, "08:00", "17:00"]] as Shift[],
    areas: [
      { slug: "salon", name: "Salón", nameEn: "Dining room", capacity: 48, maxPartySize: 10 },
      { slug: "terraza", name: "Terraza", nameEn: "Terrace", capacity: 24, maxPartySize: 8 },
      { slug: "barra", name: "Barra", nameEn: "Bar", capacity: 10, maxPartySize: 3 },
    ],
    zones: [
      { name: "Chapinero", neighborhoods: ["Chapinero Alto", "Chapinero Central", "Quinta Camacho", "Rosales"], fee: 4_900, minOrder: 30_000, freeFrom: 90_000, etaMinutes: 35 },
      { name: "Teusaquillo y La Soledad", neighborhoods: ["Teusaquillo", "La Soledad", "Palermo", "Galerías"], fee: 6_900, minOrder: 40_000, freeFrom: 120_000, etaMinutes: 45 },
      { name: "Chicó y Usaquén", neighborhoods: ["El Chicó", "El Retiro", "Usaquén", "Santa Bárbara"], fee: 8_900, minOrder: 50_000, etaMinutes: 55 },
    ],
  },
  {
    slug: "medellin",
    name: "Casa Leña El Poblado",
    address: "Carrera 00 #0-00 (dirección de demostración)",
    neighborhood: "El Poblado",
    city: "Medellín",
    department: "Antioquia",
    latitude: 6.2088,
    longitude: -75.5674,
    phone: "+57 604 555 0456",
    whatsapp: "573007654321",
    email: "poblado@casalena.example.co",
    directions: "Sobre la vía Provenza, frente al parque.",
    directionsEn: "On Provenza street, across from the park.",
    parking: "Valet parking de jueves a sábado desde las 18:00.",
    parkingEn: "Valet parking Thursday to Saturday from 6 pm.",
    isMain: false,
    sortOrder: 1,
    // Cerrado entre el almuerzo y la cena de lunes a jueves; viernes y sábado hasta la 1:00.
    hours: [
      ...everyDay([1, 2, 3, 4], "07:30", "15:30"),
      ...everyDay([1, 2, 3, 4], "18:00", "22:30"),
      ...everyDay([5, 6], "07:30", "01:00"),
      [0, "09:00", "18:00"],
    ] as Shift[],
    areas: [
      { slug: "salon", name: "Salón", nameEn: "Dining room", capacity: 36, maxPartySize: 8 },
      { slug: "terraza", name: "Terraza", nameEn: "Terrace", capacity: 30, maxPartySize: 10 },
    ],
    zones: [{ name: "El Poblado", neighborhoods: ["El Poblado", "Manila", "Provenza", "Astorga"], fee: 5_900, minOrder: 35_000, freeFrom: 100_000, etaMinutes: 40 }],
  },
];

/** Festivos y cierres especiales de fin de año (relativos al año en curso). */
export function specialDays(year: number) {
  return [
    { date: `${year}-12-24`, closed: false, open: "07:00", close: "16:00", note: "Nochebuena: cerramos temprano", noteEn: "Christmas Eve: we close early" },
    { date: `${year}-12-25`, closed: true, note: "Navidad", noteEn: "Christmas Day" },
    { date: `${year}-12-31`, closed: false, open: "07:00", close: "17:00", note: "Fin de año: cerramos temprano", noteEn: "New Year's Eve: we close early" },
    { date: `${year + 1}-01-01`, closed: true, note: "Año Nuevo", noteEn: "New Year's Day" },
  ];
}

// ------------------------------------------------------------------ menú

type CategoryDemo = { slug: string; name: string; nameEn: string; description: string; descriptionEn: string; services: MealService[]; image: string };

export const CATEGORIES: CategoryDemo[] = [
  { slug: "cafe", name: "Café", nameEn: "Coffee", description: "Café colombiano de origen, tostado cada semana.", descriptionEn: "Single-origin Colombian coffee, roasted every week.", services: [], image: PHOTOS.coffee },
  { slug: "panaderia", name: "Panadería", nameEn: "Bakery", description: "Pan de masa madre y hojaldres del horno de leña.", descriptionEn: "Sourdough bread and pastries from the wood oven.", services: ["CAFE", "ALMUERZO"], image: PHOTOS.bread },
  { slug: "desayunos", name: "Desayunos", nameEn: "Breakfast", description: "Hasta las 11:30 entre semana y todo el día en el brunch del domingo.", descriptionEn: "Until 11:30 am on weekdays and all day at Sunday brunch.", services: ["CAFE"], image: PHOTOS.eggs },
  { slug: "entradas", name: "Entradas", nameEn: "Starters", description: "Para compartir mientras se prende el fuego.", descriptionEn: "To share while the fire gets going.", services: ["ALMUERZO", "CENA"], image: PHOTOS.plate2 },
  { slug: "platos-fuertes", name: "Platos fuertes", nameEn: "Main courses", description: "Carnes, pescados y vegetales a la brasa.", descriptionEn: "Meat, fish and vegetables cooked over the embers.", services: ["ALMUERZO", "CENA"], image: PHOTOS.steak },
  { slug: "menu-del-dia", name: "Menú del día", nameEn: "Lunch of the day", description: "Sopa, plato fuerte, jugo natural y postre. De lunes a viernes, de 12:00 a 15:00.", descriptionEn: "Soup, main course, fresh juice and dessert. Monday to Friday, 12 to 3 pm.", services: ["ALMUERZO"], image: PHOTOS.foodBowl },
  { slug: "hamburguesas-y-bowls", name: "Hamburguesas y bowls", nameEn: "Burgers and bowls", description: "Rápidos, generosos y perfectos para llevar.", descriptionEn: "Quick, generous and perfect to go.", services: ["ALMUERZO", "CENA"], image: PHOTOS.burger },
  { slug: "postres", name: "Postres", nameEn: "Desserts", description: "De la pastelería de la casa.", descriptionEn: "From our in-house pastry kitchen.", services: [], image: PHOTOS.cake },
  { slug: "bebidas", name: "Bebidas", nameEn: "Drinks", description: "Jugos naturales, sodas de la casa y aguas.", descriptionEn: "Fresh juices, house sodas and water.", services: [], image: PHOTOS.juice },
  { slug: "vinos-y-cocteles", name: "Vinos y cocteles", nameEn: "Wine and cocktails", description: "Coctelería con destilados colombianos y vinos por copa.", descriptionEn: "Cocktails with Colombian spirits and wine by the glass.", services: ["CENA"], image: PHOTOS.cocktail },
];

type Modifier = { name: string; nameEn: string; min: number; max: number; options: [name: string, nameEn: string, priceDelta: number, isDefault?: boolean][] };

export type DishDemo = {
  slug: string;
  category: string;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  price: number;
  image: string;
  tags?: DishTag[];
  allergens?: Allergen[];
  services?: MealService[];
  calories?: number;
  soldCount: number;
  dishOfMonth?: boolean;
  modifiers?: Modifier[];
  /** Solo en estas sedes (por defecto, en todas). */
  onlyAt?: string[];
};

const MILK: Modifier = { name: "Leche", nameEn: "Milk", min: 1, max: 1, options: [["Entera", "Whole", 0, true], ["Deslactosada", "Lactose-free", 0], ["Avena", "Oat", 2_500], ["Almendras", "Almond", 3_000]] };
const SIZE: Modifier = { name: "Tamaño", nameEn: "Size", min: 1, max: 1, options: [["8 oz", "8 oz", 0, true], ["12 oz", "12 oz", 2_000]] };
const DONENESS: Modifier = { name: "Término de la carne", nameEn: "Doneness", min: 1, max: 1, options: [["Medio", "Medium rare", 0, true], ["Tres cuartos", "Medium well", 0], ["Bien asado", "Well done", 0]] };
const BURGER_EXTRAS: Modifier = { name: "Adiciones", nameEn: "Add-ons", min: 0, max: 3, options: [["Tocineta", "Bacon", 4_000], ["Queso extra", "Extra cheese", 3_000], ["Huevo frito", "Fried egg", 2_500], ["Aguacate", "Avocado", 3_500]] };
const WITHOUT: Modifier = { name: "Sin…", nameEn: "Without…", min: 0, max: 3, options: [["Sin cebolla", "No onion", 0], ["Sin tomate", "No tomato", 0], ["Sin salsa", "No sauce", 0]] };
const SIDE: Modifier = { name: "Acompañante", nameEn: "Side", min: 1, max: 1, options: [["Papas rústicas", "Rustic fries", 0, true], ["Ensalada verde", "Green salad", 0], ["Yuca frita", "Fried cassava", 0], ["Papas en cascos con trufa", "Truffle potato wedges", 4_500]] };
const EGGS: Modifier = { name: "Huevos", nameEn: "Eggs", min: 1, max: 1, options: [["Pericos", "Scrambled with tomato and onion", 0, true], ["Fritos", "Fried", 0], ["Revueltos", "Scrambled", 0]] };

export const DISHES: DishDemo[] = [
  // Café
  { slug: "tinto-de-origen", category: "cafe", name: "Tinto de origen", nameEn: "Single-origin black coffee", description: "Café filtrado de Huila con notas a panela y naranja.", descriptionEn: "Filtered Huila coffee with notes of panela and orange.", price: 4_500, image: PHOTOS.coffeeCup, tags: ["VEGANO", "SIN_GLUTEN", "MAS_PEDIDO"], soldCount: 980, modifiers: [SIZE] },
  { slug: "capuchino", category: "cafe", name: "Capuchino", nameEn: "Cappuccino", description: "Doble espresso con leche texturizada y cacao.", descriptionEn: "Double espresso with steamed milk and cocoa.", price: 8_500, image: PHOTOS.latte, tags: ["VEGETARIANO", "SIN_GLUTEN", "MAS_PEDIDO"], allergens: ["LACTEOS"], soldCount: 860, modifiers: [MILK] },
  { slug: "latte-de-panela", category: "cafe", name: "Latte de panela y canela", nameEn: "Panela and cinnamon latte", description: "Espresso, leche y panela orgánica del Valle de Tenza.", descriptionEn: "Espresso, milk and organic panela from Valle de Tenza.", price: 9_500, image: PHOTOS.latte, tags: ["VEGETARIANO", "SIN_GLUTEN"], allergens: ["LACTEOS"], soldCount: 430, modifiers: [MILK] },
  { slug: "metodo-v60", category: "cafe", name: "Método V60 · café de la semana", nameEn: "V60 pour-over · coffee of the week", description: "Pregunta por el origen de la semana: Nariño, Cauca o Sierra Nevada.", descriptionEn: "Ask about this week's origin: Nariño, Cauca or Sierra Nevada.", price: 11_000, image: PHOTOS.coffeeBeans, tags: ["VEGANO", "SIN_GLUTEN", "NUEVO"], soldCount: 210 },
  { slug: "cold-brew", category: "cafe", name: "Cold brew con tónica", nameEn: "Cold brew and tonic", description: "Café infusionado en frío por 18 horas con tónica y piel de limón.", descriptionEn: "Coffee steeped cold for 18 hours with tonic and lemon peel.", price: 10_500, image: PHOTOS.coffee, tags: ["VEGANO", "SIN_GLUTEN"], soldCount: 260 },
  { slug: "chocolate-santafereno", category: "cafe", name: "Chocolate santafereño", nameEn: "Santa Fe hot chocolate", description: "Chocolate de mesa con queso campesino y almojábana.", descriptionEn: "Traditional hot chocolate with farmer's cheese and almojábana bread.", price: 14_500, image: PHOTOS.coffeeCup, tags: ["VEGETARIANO"], allergens: ["LACTEOS", "GLUTEN", "HUEVO"], soldCount: 340, services: ["CAFE"] },

  // Panadería
  { slug: "pan-de-masa-madre", category: "panaderia", name: "Pan de masa madre", nameEn: "Sourdough loaf", description: "Fermentación de 36 horas, horneado en leña. Pieza de 700 g.", descriptionEn: "36-hour fermentation, baked in the wood oven. 700 g loaf.", price: 18_000, image: PHOTOS.bread, tags: ["VEGANO", "MAS_PEDIDO"], allergens: ["GLUTEN"], soldCount: 520 },
  { slug: "croissant-mantequilla", category: "panaderia", name: "Croissant de mantequilla", nameEn: "Butter croissant", description: "Hojaldre de 27 capas con mantequilla de Ubaté.", descriptionEn: "27-layer pastry with Ubaté butter.", price: 7_500, image: PHOTOS.croissant, tags: ["VEGETARIANO", "MAS_PEDIDO"], allergens: ["GLUTEN", "LACTEOS", "HUEVO"], soldCount: 760 },
  { slug: "almojabanas", category: "panaderia", name: "Almojábanas (2)", nameEn: "Almojábanas (2)", description: "Pan de queso y cuajada, recién salido del horno.", descriptionEn: "Cheese and curd bread, fresh from the oven.", price: 6_500, image: PHOTOS.bread, tags: ["VEGETARIANO", "SIN_GLUTEN"], allergens: ["LACTEOS", "HUEVO"], soldCount: 610 },
  { slug: "pandebono", category: "panaderia", name: "Pandebono", nameEn: "Pandebono cheese bread", description: "De yuca y queso costeño, crocante por fuera.", descriptionEn: "Made with cassava and coastal cheese, crisp outside.", price: 4_000, image: PHOTOS.croissant, tags: ["VEGETARIANO", "SIN_GLUTEN"], allergens: ["LACTEOS", "HUEVO"], soldCount: 480 },
  { slug: "rollo-de-canela", category: "panaderia", name: "Rollo de canela y arequipe", nameEn: "Cinnamon and dulce de leche roll", description: "Masa brioche, canela de Ceilán y arequipe de la casa.", descriptionEn: "Brioche dough, Ceylon cinnamon and house dulce de leche.", price: 9_000, image: PHOTOS.croissant, tags: ["VEGETARIANO", "NUEVO"], allergens: ["GLUTEN", "LACTEOS", "HUEVO"], soldCount: 190 },
  { slug: "pan-de-bono-relleno", category: "panaderia", name: "Pandeyuca relleno de bocadillo", nameEn: "Cassava bread filled with guava paste", description: "Pandeyuca tibio con bocadillo veleño.", descriptionEn: "Warm cassava bread with Vélez guava paste.", price: 5_500, image: PHOTOS.bread, tags: ["VEGETARIANO", "SIN_GLUTEN"], allergens: ["LACTEOS"], soldCount: 150 },

  // Desayunos
  { slug: "calentado-de-la-casa", category: "desayunos", name: "Calentado de la casa", nameEn: "House calentado", description: "Fríjoles, arroz, chorizo a la leña, huevo, arepa y hogao.", descriptionEn: "Beans, rice, wood-fired chorizo, egg, arepa and hogao sauce.", price: 26_000, image: PHOTOS.eggs, tags: ["MAS_PEDIDO"], allergens: ["HUEVO"], soldCount: 540, modifiers: [EGGS] },
  { slug: "huevos-pericos", category: "desayunos", name: "Huevos pericos con arepa", nameEn: "Pericos eggs with arepa", description: "Huevos con tomate y cebolla larga, arepa de maíz pelado y queso.", descriptionEn: "Eggs with tomato and scallion, white-corn arepa and cheese.", price: 19_500, image: PHOTOS.eggs, tags: ["VEGETARIANO", "SIN_GLUTEN"], allergens: ["HUEVO", "LACTEOS"], soldCount: 420 },
  { slug: "tostada-de-aguacate", category: "desayunos", name: "Tostada de aguacate", nameEn: "Avocado toast", description: "Masa madre, aguacate Hass, huevo pochado y semillas.", descriptionEn: "Sourdough, Hass avocado, poached egg and seeds.", price: 24_000, image: PHOTOS.toast, tags: ["VEGETARIANO"], allergens: ["GLUTEN", "HUEVO", "AJONJOLI"], soldCount: 390 },
  { slug: "pancakes-de-banano", category: "desayunos", name: "Pancakes de banano", nameEn: "Banana pancakes", description: "Con miel de caña, frutos rojos y crema batida.", descriptionEn: "With cane syrup, berries and whipped cream.", price: 22_000, image: PHOTOS.pancakes, tags: ["VEGETARIANO"], allergens: ["GLUTEN", "LACTEOS", "HUEVO"], soldCount: 360 },
  { slug: "changua", category: "desayunos", name: "Changua", nameEn: "Changua (milk and egg soup)", description: "Caldo de leche con huevo, cilantro, cebolla larga y calado.", descriptionEn: "Milk broth with egg, cilantro, scallion and toasted bread.", price: 16_500, image: PHOTOS.foodBowl, tags: ["VEGETARIANO"], allergens: ["LACTEOS", "HUEVO", "GLUTEN"], soldCount: 140 },
  { slug: "bowl-de-acai", category: "desayunos", name: "Bowl de açaí y granola", nameEn: "Açaí and granola bowl", description: "Açaí, banano, granola de la casa y miel de abejas de Boyacá.", descriptionEn: "Açaí, banana, house granola and Boyacá honey.", price: 21_000, image: PHOTOS.healthyBowl, tags: ["VEGETARIANO", "NUEVO"], allergens: ["FRUTOS_SECOS", "GLUTEN"], soldCount: 220 },

  // Entradas
  { slug: "empanadas-de-pipian", category: "entradas", name: "Empanadas de pipián (4)", nameEn: "Pipián empanadas (4)", description: "Receta caucana con ají de maní.", descriptionEn: "Cauca-style recipe with peanut hot sauce.", price: 16_000, image: PHOTOS.plate2, tags: ["VEGETARIANO", "SIN_GLUTEN", "MAS_PEDIDO"], allergens: ["MANI"], soldCount: 470 },
  { slug: "chicharron-de-la-casa", category: "entradas", name: "Chicharrón a la leña", nameEn: "Wood-fired pork belly", description: "Chicharrón crocante con limón, arepa y guacamole.", descriptionEn: "Crispy pork belly with lime, arepa and guacamole.", price: 28_000, image: PHOTOS.plate, tags: ["SIN_GLUTEN"], soldCount: 330 },
  { slug: "ceviche-de-corvina", category: "entradas", name: "Ceviche de corvina", nameEn: "Sea bass ceviche", description: "Leche de tigre de maracuyá, cebolla morada y chips de plátano.", descriptionEn: "Passion fruit tiger's milk, red onion and plantain chips.", price: 34_000, image: PHOTOS.plate2, tags: ["SIN_GLUTEN", "PICANTE"], allergens: ["PESCADO"], soldCount: 280 },
  { slug: "patacones-con-hogao", category: "entradas", name: "Patacones con hogao", nameEn: "Patacones with hogao", description: "Plátano verde frito, hogao y queso costeño.", descriptionEn: "Fried green plantain, hogao sauce and coastal cheese.", price: 18_000, image: PHOTOS.plate, tags: ["VEGETARIANO", "SIN_GLUTEN"], allergens: ["LACTEOS"], soldCount: 250 },
  { slug: "burrata-y-tomates", category: "entradas", name: "Burrata con tomates asados", nameEn: "Burrata with roasted tomatoes", description: "Tomates de la sabana a la brasa, albahaca y pan de masa madre.", descriptionEn: "Ember-roasted local tomatoes, basil and sourdough.", price: 36_000, image: PHOTOS.plate2, tags: ["VEGETARIANO"], allergens: ["LACTEOS", "GLUTEN"], soldCount: 200, services: ["CENA"] },
  { slug: "pulpo-a-la-brasa", category: "entradas", name: "Pulpo a la brasa", nameEn: "Grilled octopus", description: "Con puré de papa criolla y ají dulce.", descriptionEn: "With yellow potato purée and sweet pepper.", price: 42_000, image: PHOTOS.plate, tags: ["SIN_GLUTEN", "NUEVO"], allergens: ["MARISCOS", "LACTEOS"], soldCount: 120, services: ["CENA"] },

  // Platos fuertes
  { slug: "punta-de-anca", category: "platos-fuertes", name: "Punta de anca a la leña", nameEn: "Wood-fired picanha", description: "350 g de res madurada, chimichurri y acompañante.", descriptionEn: "350 g dry-aged beef, chimichurri and a side.", price: 62_000, image: PHOTOS.steak, tags: ["SIN_GLUTEN", "MAS_PEDIDO"], soldCount: 510, modifiers: [DONENESS, SIDE], dishOfMonth: true },
  { slug: "costillas-de-cerdo", category: "platos-fuertes", name: "Costillas de cerdo en panela", nameEn: "Panela-glazed pork ribs", description: "Cocción lenta de 8 horas, glaseado de panela y café.", descriptionEn: "Slow-cooked for 8 hours, panela and coffee glaze.", price: 54_000, image: PHOTOS.steak2, tags: ["SIN_GLUTEN"], soldCount: 310, modifiers: [SIDE] },
  { slug: "trucha-de-tota", category: "platos-fuertes", name: "Trucha de Tota al carbón", nameEn: "Charcoal-grilled Tota trout", description: "Trucha entera, mantequilla de alcaparras y papa criolla.", descriptionEn: "Whole trout, caper butter and yellow potatoes.", price: 48_000, image: PHOTOS.plate2, tags: ["SIN_GLUTEN"], allergens: ["PESCADO", "LACTEOS"], soldCount: 230 },
  { slug: "pollo-campesino", category: "platos-fuertes", name: "Medio pollo campesino", nameEn: "Half free-range chicken", description: "Marinado en hierbas, asado en leña, con arepa y ensalada.", descriptionEn: "Herb-marinated and wood-roasted, with arepa and salad.", price: 42_000, image: PHOTOS.plate, tags: ["SIN_GLUTEN", "MAS_PEDIDO"], soldCount: 450, modifiers: [SIDE] },
  { slug: "risotto-de-hongos", category: "platos-fuertes", name: "Risotto de hongos de la sabana", nameEn: "Local mushroom risotto", description: "Arroz arborio, hongos portobello y orellanas, queso madurado.", descriptionEn: "Arborio rice, portobello and oyster mushrooms, aged cheese.", price: 44_000, image: PHOTOS.pasta, tags: ["VEGETARIANO", "SIN_GLUTEN"], allergens: ["LACTEOS", "SULFITOS"], soldCount: 260 },
  { slug: "coliflor-a-la-brasa", category: "platos-fuertes", name: "Coliflor entera a la brasa", nameEn: "Whole ember-roasted cauliflower", description: "Tahini, granada y almendras tostadas.", descriptionEn: "Tahini, pomegranate and toasted almonds.", price: 38_000, image: PHOTOS.healthyBowl, tags: ["VEGANO", "SIN_GLUTEN", "NUEVO"], allergens: ["AJONJOLI", "FRUTOS_SECOS"], soldCount: 140 },

  // Menú del día
  { slug: "corrientazo-de-res", category: "menu-del-dia", name: "Menú del día · res", nameEn: "Lunch of the day · beef", description: "Sopa del día, sobrebarriga en salsa criolla, arroz, ensalada, jugo y postre.", descriptionEn: "Soup of the day, braised flank steak in creole sauce, rice, salad, juice and dessert.", price: 24_000, image: PHOTOS.foodBowl, tags: ["MAS_PEDIDO"], soldCount: 890 },
  { slug: "corrientazo-de-pollo", category: "menu-del-dia", name: "Menú del día · pollo", nameEn: "Lunch of the day · chicken", description: "Sopa del día, pechuga a la plancha, arroz, maduro, jugo y postre.", descriptionEn: "Soup of the day, grilled chicken breast, rice, sweet plantain, juice and dessert.", price: 22_000, image: PHOTOS.plate, tags: ["SIN_GLUTEN"], soldCount: 720 },
  { slug: "corrientazo-de-pescado", category: "menu-del-dia", name: "Menú del día · pescado", nameEn: "Lunch of the day · fish", description: "Sopa del día, filete de tilapia, arroz con coco, patacón, jugo y postre.", descriptionEn: "Soup of the day, tilapia fillet, coconut rice, patacón, juice and dessert.", price: 26_000, image: PHOTOS.plate2, allergens: ["PESCADO"], soldCount: 380 },
  { slug: "corrientazo-vegetariano", category: "menu-del-dia", name: "Menú del día · vegetariano", nameEn: "Lunch of the day · vegetarian", description: "Sopa del día, lentejas guisadas, arroz integral, aguacate, jugo y postre.", descriptionEn: "Soup of the day, stewed lentils, brown rice, avocado, juice and dessert.", price: 21_000, image: PHOTOS.healthyBowl, tags: ["VEGETARIANO", "SIN_GLUTEN"], soldCount: 300 },
  { slug: "ajiaco-santafereno", category: "menu-del-dia", name: "Ajiaco santafereño", nameEn: "Bogotá-style ajiaco soup", description: "Tres papas, pollo, guascas, mazorca, alcaparras, crema y aguacate. Solo miércoles y sábados.", descriptionEn: "Three potatoes, chicken, guascas herb, corn, capers, cream and avocado. Wednesdays and Saturdays only.", price: 32_000, image: PHOTOS.foodBowl, tags: ["SIN_GLUTEN", "MAS_PEDIDO"], allergens: ["LACTEOS"], soldCount: 520, onlyAt: ["chapinero"] },
  { slug: "bandeja-paisa", category: "menu-del-dia", name: "Bandeja paisa", nameEn: "Bandeja paisa platter", description: "Fríjoles, arroz, carne molida, chicharrón, chorizo, huevo, maduro y arepa.", descriptionEn: "Beans, rice, ground beef, pork belly, chorizo, egg, sweet plantain and arepa.", price: 38_000, image: PHOTOS.plate, tags: ["MAS_PEDIDO"], allergens: ["HUEVO"], soldCount: 470, onlyAt: ["medellin"] },

  // Hamburguesas y bowls
  { slug: "hamburguesa-lena", category: "hamburguesas-y-bowls", name: "Hamburguesa Leña", nameEn: "Leña burger", description: "200 g de res a la brasa, queso doble crema, cebolla caramelizada y salsa de la casa.", descriptionEn: "200 g ember-grilled beef, double-cream cheese, caramelized onion and house sauce.", price: 34_000, image: PHOTOS.burger, tags: ["MAS_PEDIDO"], allergens: ["GLUTEN", "LACTEOS", "HUEVO", "MOSTAZA"], soldCount: 830, modifiers: [DONENESS, BURGER_EXTRAS, WITHOUT, SIDE] },
  { slug: "hamburguesa-picante", category: "hamburguesas-y-bowls", name: "Hamburguesa ají y fuego", nameEn: "Chili and fire burger", description: "Res, queso pepper jack, jalapeños asados y mayonesa de ají.", descriptionEn: "Beef, pepper jack, roasted jalapeños and chili mayo.", price: 36_000, image: PHOTOS.burger2, tags: ["PICANTE"], allergens: ["GLUTEN", "LACTEOS", "HUEVO"], soldCount: 410, modifiers: [DONENESS, BURGER_EXTRAS, WITHOUT, SIDE] },
  { slug: "hamburguesa-de-garbanzo", category: "hamburguesas-y-bowls", name: "Hamburguesa de garbanzo", nameEn: "Chickpea burger", description: "Garbanzo y remolacha, mayonesa vegana de aguacate y pan de papa.", descriptionEn: "Chickpea and beet patty, vegan avocado mayo and potato bun.", price: 30_000, image: PHOTOS.burger2, tags: ["VEGANO"], allergens: ["GLUTEN", "SOYA"], soldCount: 190, modifiers: [WITHOUT, SIDE] },
  { slug: "bowl-de-pollo", category: "hamburguesas-y-bowls", name: "Bowl de pollo a la brasa", nameEn: "Grilled chicken bowl", description: "Arroz de coco, pollo, aguacate, maíz asado, pico de gallo y suero costeño.", descriptionEn: "Coconut rice, chicken, avocado, grilled corn, pico de gallo and coastal sour cream.", price: 29_000, image: PHOTOS.bowl, tags: ["SIN_GLUTEN", "MAS_PEDIDO"], allergens: ["LACTEOS"], soldCount: 560, modifiers: [WITHOUT] },
  { slug: "bowl-vegano", category: "hamburguesas-y-bowls", name: "Bowl verde vegano", nameEn: "Green vegan bowl", description: "Quinua, garbanzos rostizados, kale, aguacate y vinagreta de cilantro.", descriptionEn: "Quinoa, roasted chickpeas, kale, avocado and cilantro dressing.", price: 27_000, image: PHOTOS.healthyBowl, tags: ["VEGANO", "SIN_GLUTEN"], soldCount: 280 },
  { slug: "pizza-de-lena", category: "hamburguesas-y-bowls", name: "Pizza de horno de leña", nameEn: "Wood-oven pizza", description: "Masa madre, tomate San Marzano, mozzarella y albahaca.", descriptionEn: "Sourdough base, San Marzano tomato, mozzarella and basil.", price: 33_000, image: PHOTOS.pizza, tags: ["VEGETARIANO"], allergens: ["GLUTEN", "LACTEOS"], soldCount: 370, modifiers: [{ name: "Adiciones", nameEn: "Toppings", min: 0, max: 3, options: [["Pepperoni", "Pepperoni", 5_000], ["Champiñones", "Mushrooms", 3_500], ["Jamón serrano", "Serrano ham", 7_000]] }] },

  // Postres
  { slug: "tres-leches-de-cafe", category: "postres", name: "Tres leches de café", nameEn: "Coffee tres leches cake", description: "Bizcocho húmedo con café de origen y merengue tostado.", descriptionEn: "Moist sponge cake with single-origin coffee and torched meringue.", price: 15_000, image: PHOTOS.cake, tags: ["VEGETARIANO", "MAS_PEDIDO"], allergens: ["GLUTEN", "LACTEOS", "HUEVO"], soldCount: 590 },
  { slug: "brevas-con-arequipe", category: "postres", name: "Brevas con arequipe", nameEn: "Figs with dulce de leche", description: "Brevas caladas, arequipe y queso campesino.", descriptionEn: "Candied figs, dulce de leche and farmer's cheese.", price: 13_000, image: PHOTOS.dessert, tags: ["VEGETARIANO", "SIN_GLUTEN"], allergens: ["LACTEOS"], soldCount: 260 },
  { slug: "volcan-de-chocolate", category: "postres", name: "Volcán de chocolate colombiano", nameEn: "Colombian chocolate lava cake", description: "Chocolate 70 % de Tumaco y helado de vainilla.", descriptionEn: "70% Tumaco chocolate and vanilla ice cream.", price: 17_000, image: PHOTOS.cake, tags: ["VEGETARIANO"], allergens: ["GLUTEN", "LACTEOS", "HUEVO"], soldCount: 420 },
  { slug: "helado-de-maracuya", category: "postres", name: "Sorbete de maracuyá y lulo", nameEn: "Passion fruit and lulo sorbet", description: "Dos bolas de sorbete artesanal sin lácteos.", descriptionEn: "Two scoops of dairy-free artisan sorbet.", price: 11_000, image: PHOTOS.iceCream, tags: ["VEGANO", "SIN_GLUTEN"], soldCount: 210 },
  { slug: "postre-de-natas", category: "postres", name: "Postre de natas", nameEn: "Natas pudding", description: "Receta boyacense de la abuela de la pastelera, con uvas pasas.", descriptionEn: "Our pastry chef's grandmother's Boyacá recipe, with raisins.", price: 12_500, image: PHOTOS.dessert, tags: ["VEGETARIANO", "SIN_GLUTEN", "NUEVO"], allergens: ["LACTEOS", "HUEVO"], soldCount: 90 },
  { slug: "cheesecake-de-uchuva", category: "postres", name: "Cheesecake de uchuva", nameEn: "Goldenberry cheesecake", description: "Base de galleta de avena y coulis de uchuva.", descriptionEn: "Oat cookie base and goldenberry coulis.", price: 16_000, image: PHOTOS.cake, tags: ["VEGETARIANO"], allergens: ["GLUTEN", "LACTEOS", "HUEVO"], soldCount: 300 },

  // Bebidas
  { slug: "limonada-de-coco", category: "bebidas", name: "Limonada de coco", nameEn: "Coconut lemonade", description: "Limón, leche de coco y hielo frappé.", descriptionEn: "Lime, coconut milk and crushed ice.", price: 11_000, image: PHOTOS.juice, tags: ["VEGANO", "SIN_GLUTEN", "MAS_PEDIDO"], soldCount: 740 },
  { slug: "jugo-natural", category: "bebidas", name: "Jugo natural del día", nameEn: "Fresh juice of the day", description: "Lulo, mora, maracuyá o guanábana, en agua o en leche.", descriptionEn: "Lulo, blackberry, passion fruit or soursop, with water or milk.", price: 8_500, image: PHOTOS.juice, tags: ["VEGETARIANO", "SIN_GLUTEN"], soldCount: 650, modifiers: [{ name: "Preparación", nameEn: "Made with", min: 1, max: 1, options: [["En agua", "Water", 0, true], ["En leche", "Milk", 1_500]] }] },
  { slug: "soda-de-la-casa", category: "bebidas", name: "Soda de frutos rojos y romero", nameEn: "Berry and rosemary soda", description: "Soda artesanal con frutos rojos, romero y limón.", descriptionEn: "Craft soda with berries, rosemary and lemon.", price: 10_000, image: PHOTOS.juice, tags: ["VEGANO", "SIN_GLUTEN", "NUEVO"], soldCount: 180 },
  { slug: "aguapanela-con-limon", category: "bebidas", name: "Aguapanela con limón", nameEn: "Panela water with lime", description: "Fría o caliente, con queso si la pides caliente.", descriptionEn: "Cold or hot, with cheese if you have it hot.", price: 6_000, image: PHOTOS.juice, tags: ["VEGANO", "SIN_GLUTEN"], soldCount: 230 },
  { slug: "agua-con-gas", category: "bebidas", name: "Agua con o sin gas", nameEn: "Still or sparkling water", description: "Botella de 500 ml.", descriptionEn: "500 ml bottle.", price: 5_500, image: PHOTOS.juice, tags: ["VEGANO", "SIN_GLUTEN"], soldCount: 400 },
  { slug: "kombucha", category: "bebidas", name: "Kombucha de jengibre", nameEn: "Ginger kombucha", description: "Fermentada en casa, con jengibre y cúrcuma.", descriptionEn: "Brewed in-house, with ginger and turmeric.", price: 12_000, image: PHOTOS.juice, tags: ["VEGANO", "SIN_GLUTEN"], soldCount: 120 },

  // Vinos y cocteles
  { slug: "coctel-lena", category: "vinos-y-cocteles", name: "Leña old fashioned", nameEn: "Leña old fashioned", description: "Ron colombiano añejo, panela ahumada y amargo de naranja.", descriptionEn: "Aged Colombian rum, smoked panela and orange bitters.", price: 32_000, image: PHOTOS.cocktail, tags: ["VEGANO", "SIN_GLUTEN", "MAS_PEDIDO"], soldCount: 360 },
  { slug: "aguardiente-sour", category: "vinos-y-cocteles", name: "Aguardiente sour de lulo", nameEn: "Lulo aguardiente sour", description: "Aguardiente sin azúcar, lulo, limón y clara de huevo.", descriptionEn: "Sugar-free aguardiente, lulo, lime and egg white.", price: 28_000, image: PHOTOS.cocktail2, tags: ["VEGETARIANO", "SIN_GLUTEN"], allergens: ["HUEVO"], soldCount: 290 },
  { slug: "gin-tonic-andino", category: "vinos-y-cocteles", name: "Gin tonic andino", nameEn: "Andean gin and tonic", description: "Ginebra colombiana, tónica, uchuva y hierbabuena.", descriptionEn: "Colombian gin, tonic, goldenberry and mint.", price: 30_000, image: PHOTOS.cocktail2, tags: ["VEGANO", "SIN_GLUTEN"], soldCount: 250 },
  { slug: "copa-vino-tinto", category: "vinos-y-cocteles", name: "Copa de vino tinto de la casa", nameEn: "Glass of house red wine", description: "Malbec mendocino seleccionado para las carnes a la brasa.", descriptionEn: "Mendoza Malbec chosen for our grilled meats.", price: 26_000, image: PHOTOS.wine, tags: ["VEGANO", "SIN_GLUTEN"], allergens: ["SULFITOS"], soldCount: 330 },
  { slug: "copa-vino-blanco", category: "vinos-y-cocteles", name: "Copa de vino blanco de la casa", nameEn: "Glass of house white wine", description: "Sauvignon blanc chileno, fresco y cítrico.", descriptionEn: "Chilean sauvignon blanc, fresh and citrusy.", price: 25_000, image: PHOTOS.wine, tags: ["VEGANO", "SIN_GLUTEN"], allergens: ["SULFITOS"], soldCount: 210 },
  { slug: "cerveza-artesanal", category: "vinos-y-cocteles", name: "Cerveza artesanal bogotana", nameEn: "Bogotá craft beer", description: "Pregunta por la rubia, roja y negra de la semana.", descriptionEn: "Ask about this week's blonde, red and stout.", price: 14_000, image: PHOTOS.cocktail, tags: ["VEGANO"], allergens: ["GLUTEN"], soldCount: 380 },
];

export const TASTING_MENU = {
  slug: "degustacion-fuego",
  name: "Degustación «Fuego lento» · 7 tiempos",
  nameEn: "“Slow fire” tasting menu · 7 courses",
  description: "Un recorrido por las regiones de Colombia cocinado con leña, carbón y ceniza. De martes a sábado desde las 18:00, con reserva.",
  descriptionEn: "A journey through Colombia's regions cooked with wood, charcoal and ash. Tuesday to Saturday from 6 pm, booking required.",
  price: 260_000,
  pairingPrice: 150_000,
  courses: [
    { name: "Arepa de ceniza", nameEn: "Ash-baked arepa", description: "Maíz pelado, mantequilla de hormiga culona y suero.", descriptionEn: "White corn, culona ant butter and sour cream.", pairing: "Espumoso brut", pairingEn: "Brut sparkling wine" },
    { name: "Ceviche de pescado del Pacífico", nameEn: "Pacific fish ceviche", description: "Leche de tigre de borojó y coco tostado.", descriptionEn: "Borojó tiger's milk and toasted coconut.", pairing: "Sauvignon blanc", pairingEn: "Sauvignon blanc" },
    { name: "Ajiaco de humo", nameEn: "Smoked ajiaco", description: "Consomé de papa criolla ahumada y guascas.", descriptionEn: "Smoked yellow potato consommé with guascas.", pairing: "Chardonnay sin barrica", pairingEn: "Unoaked chardonnay" },
    { name: "Trucha de Tota a la leña", nameEn: "Wood-fired Tota trout", description: "Beurre blanc de uchuva.", descriptionEn: "Goldenberry beurre blanc.", pairing: "Pinot noir", pairingEn: "Pinot noir" },
    { name: "Cerdo en panela y café", nameEn: "Pork in panela and coffee", description: "Panceta glaseada, puré de ahuyama.", descriptionEn: "Glazed pork belly, squash purée.", pairing: "Garnacha", pairingEn: "Grenache" },
    { name: "Res madurada al carbón", nameEn: "Charcoal-grilled dry-aged beef", description: "Chimichurri de hierbas de la sabana.", descriptionEn: "Local herb chimichurri.", pairing: "Malbec reserva", pairingEn: "Malbec reserva" },
    { name: "Cacao de Tumaco", nameEn: "Tumaco cacao", description: "Texturas de chocolate 70 % y sorbete de lulo.", descriptionEn: "70% chocolate textures and lulo sorbet.", pairing: "Ron añejo 12 años", pairingEn: "12-year aged rum" },
  ],
};

/**
 * Eventos: `inDays` cuenta desde el día del seed; `at` es la hora de inicio en Bogotá.
 * `weekday` (0 = domingo) mueve la fecha al siguiente día de la semana que corresponde (el brunch cae en domingo).
 */
export const EVENTS: { slug: string; title: string; titleEn: string; summary: string; summaryEn: string; description: string; descriptionEn: string; inDays: number; weekday?: number; at: string; hours: number; price: number; capacity: number | null; image: string }[] = [
  { slug: "noche-de-jazz", title: "Noche de jazz junto al fuego", titleEn: "Fireside jazz night", summary: "Trío de jazz en vivo, cocteles de autor y menú de picadas.", summaryEn: "Live jazz trio, signature cocktails and a sharing menu.", description: "Cada jueves el salón se apaga un poco y suena el trío de la casa. Entrada libre con reserva; cupos limitados en barra.", descriptionEn: "Every Thursday we dim the lights and the house trio takes the stage. Free entry with a booking; limited bar seats.", inDays: 3, weekday: 4, at: "20:00", hours: 3, price: 0, capacity: 60, image: PHOTOS.interior2 },
  { slug: "clase-de-arepas", title: "Clase de arepas de la abuela", titleEn: "Grandma's arepa class", summary: "Aprende a hacer arepas de maíz pelado, de choclo y boyacenses.", summaryEn: "Learn to make white-corn, sweet-corn and Boyacá-style arepas.", description: "Dos horas con nuestra chef en la cocina abierta. Incluye delantal, recetario y almuerzo con lo que prepares.", descriptionEn: "Two hours with our chef in the open kitchen. Includes an apron, recipe booklet and lunch with what you cook.", inDays: 9, at: "10:00", hours: 2, price: 120_000, capacity: 12, image: PHOTOS.bread },
  { slug: "brunch-de-domingo", title: "Brunch de domingo con música", titleEn: "Sunday brunch with live music", summary: "Desayunos, mimosas y música acústica para empezar el domingo.", summaryEn: "Breakfast, mimosas and acoustic music to start your Sunday.", description: "Carta de brunch completa, estación de pan recién horneado y mimosas sin fin por un valor adicional.", descriptionEn: "Full brunch menu, freshly baked bread station and bottomless mimosas for an extra charge.", inDays: 2, weekday: 0, at: "09:00", hours: 5, price: 0, capacity: null, image: PHOTOS.pancakes },
  { slug: "cena-de-maridaje", title: "Cena de maridaje: vinos de Mendoza", titleEn: "Pairing dinner: Mendoza wines", summary: "Cinco tiempos a la leña con cinco vinos argentinos presentados por su enólogo.", summaryEn: "Five wood-fired courses with five Argentine wines presented by their winemaker.", description: "Una noche especial con el menú de degustación adaptado y la visita del enólogo de la bodega invitada.", descriptionEn: "A special night with an adapted tasting menu and a visit from the guest winery's winemaker.", inDays: 16, at: "19:30", hours: 3, price: 320_000, capacity: 30, image: PHOTOS.wine },
];

export const TEAM = [
  { name: "Mariana Rocha", role: "Chef ejecutiva", roleEn: "Executive chef", bio: "Creció entre fogones en Tunja y se formó en Lima y San Sebastián. Volvió para cocinar Colombia con fuego.", bioEn: "She grew up around wood stoves in Tunja and trained in Lima and San Sebastián. She came back to cook Colombia with fire.", photo: PHOTOS.dining },
  { name: "Lucía Benavides", role: "Pastelera", roleEn: "Pastry chef", bio: "Rescata los postres de las abuelas boyacenses y los reinterpreta con cacao de Tumaco y frutas de la sabana.", bioEn: "She revives traditional Boyacá desserts and reinterprets them with Tumaco cacao and local fruit.", photo: PHOTOS.cake },
  { name: "Andrés Salgado", role: "Barista y tostador", roleEn: "Barista and roaster", bio: "Campeón regional de barismo. Compra directamente a fincas de Huila, Nariño y la Sierra Nevada.", bioEn: "Regional barista champion. He buys directly from farms in Huila, Nariño and the Sierra Nevada.", photo: PHOTOS.coffeeBeans },
];

export const REVIEWS: { author: string; rating: number; title?: string; body: string; locale?: "es" | "en"; featured?: boolean; source?: "SITE" | "GOOGLE"; pending?: boolean }[] = [
  { author: "Catalina M.", rating: 5, title: "La punta de anca, increíble", body: "Pedimos la punta de anca y las costillas. Todo en su punto y la atención excelente. Volveremos.", featured: true },
  { author: "Juan Pablo R.", rating: 5, body: "El mejor capuchino de Chapinero y los croissants salen calientes a las 7:30.", featured: true, source: "GOOGLE" },
  { author: "Sarah K.", rating: 5, title: "A must in Bogotá", body: "The tasting menu was a journey through Colombia. The wine pairing was spot on.", locale: "en", featured: true },
  { author: "Diana P.", rating: 4, body: "El menú del día es muy completo para el precio. A veces hay fila al mediodía, mejor pedir para llevar." },
  { author: "Felipe G.", rating: 5, body: "Celebramos un cumpleaños en la terraza y nos sorprendieron con postre y velita. Muy recomendado.", featured: true },
  { author: "Laura V.", rating: 5, body: "El brunch del domingo con música en vivo es un plan perfecto en familia.", source: "GOOGLE" },
  { author: "Michael T.", rating: 4, body: "Great burgers and the lulo sour is fantastic. Service a bit slow on Friday night.", locale: "en" },
  { author: "Andrea C.", rating: 5, body: "Pedí a domicilio y llegó todo caliente y bien empacado. Mejor precio que en las apps." },
  { author: "Santiago H.", rating: 5, body: "El ajiaco de los miércoles sabe a casa. Las porciones son generosas." },
  { author: "Valentina O.", rating: 4, body: "Muy buen café de especialidad. Me gustaría que hubiera más opciones veganas en el desayuno." },
  { author: "Carlos E.", rating: 5, body: "La clase de arepas fue divertidísima. Salimos con recetario y la barriga llena." },
  { author: "Emily R.", rating: 5, body: "Loved the coffee of the week on V60. The barista explained every origin.", locale: "en", source: "GOOGLE" },
  { author: "Natalia B.", rating: 5, body: "La tres leches de café es el mejor postre que he probado en Bogotá." },
  { author: "Ricardo L.", rating: 3, body: "La comida muy buena pero la música estaba un poco alta para conversar." },
  { author: "Paula S.", rating: 5, body: "Reservar por la web fue facilísimo y me confirmaron por WhatsApp al instante." },
  { author: "Tomás A.", rating: 4, body: "La hamburguesa Leña es enorme y muy jugosa. Las papas rústicas, de lo mejor." },
  { author: "Isabella N.", rating: 5, body: "Atención impecable. Nos recomendaron el vino perfecto para la carne." },
  { author: "David W.", rating: 5, body: "Best brunch spot in Chapinero. Changua was a fun discovery!", locale: "en" },
  { author: "Manuela F.", rating: 5, body: "El pan de masa madre lo compro cada semana para la casa." },
  { author: "Jorge I.", rating: 4, body: "Buen lugar para almuerzos de trabajo, rápido y con wifi." },
  { author: "Camila D.", rating: 5, body: "La terraza de noche es preciosa. El coctel Leña, obligatorio." },
  { author: "Alejandro Z.", rating: 5, body: "Fuimos a la noche de jazz y fue de las mejores noches del año." },
  // Pendientes de moderación (para el panel).
  { author: "Mónica Q.", rating: 5, body: "Excelente el bowl de pollo, lo pido cada semana a la oficina.", pending: true },
  { author: "Héctor J.", rating: 2, body: "Mi pedido llegó 20 minutos tarde, aunque la comida estaba buena.", pending: true },
  { author: "Olivia P.", rating: 5, body: "Wonderful staff, they made our anniversary unforgettable.", locale: "en", pending: true },
];

export const GALLERY: { url: string; alt: string; altEn: string; category: "COMIDA" | "LUGAR" | "EVENTOS" }[] = [
  { url: PHOTOS.steak, alt: "Punta de anca a la leña", altEn: "Wood-fired picanha", category: "COMIDA" },
  { url: PHOTOS.bread, alt: "Pan de masa madre recién horneado", altEn: "Freshly baked sourdough", category: "COMIDA" },
  { url: PHOTOS.latte, alt: "Capuchino con arte latte", altEn: "Cappuccino with latte art", category: "COMIDA" },
  { url: PHOTOS.burger, alt: "Hamburguesa Leña con papas rústicas", altEn: "Leña burger with rustic fries", category: "COMIDA" },
  { url: PHOTOS.cake, alt: "Tres leches de café", altEn: "Coffee tres leches cake", category: "COMIDA" },
  { url: PHOTOS.cocktail, alt: "Coctel Leña old fashioned", altEn: "Leña old fashioned cocktail", category: "COMIDA" },
  { url: PHOTOS.interior, alt: "Salón principal de noche", altEn: "Main dining room at night", category: "LUGAR" },
  { url: PHOTOS.interior2, alt: "Barra y cocina abierta", altEn: "Bar and open kitchen", category: "LUGAR" },
  { url: PHOTOS.interior3, alt: "Terraza con luces", altEn: "Terrace with string lights", category: "LUGAR" },
  { url: PHOTOS.dining, alt: "Mesa servida para la degustación", altEn: "Table set for the tasting menu", category: "LUGAR" },
  { url: PHOTOS.wine, alt: "Cena de maridaje", altEn: "Wine pairing dinner", category: "EVENTOS" },
  { url: PHOTOS.pancakes, alt: "Brunch de domingo", altEn: "Sunday brunch", category: "EVENTOS" },
];

export const COUPONS = [
  { code: "BIENVENIDA10", description: "10 % en tu primer pedido directo (mínimo $40.000)", type: "PERCENT" as const, value: 10, minSubtotal: 40_000, firstOrderOnly: true },
  { code: "RECOGEENTIENDA", description: "$5.000 de descuento al recoger en la sede", type: "FIXED" as const, value: 5_000, minSubtotal: 30_000, orderType: "PICKUP" as const },
];

/** Clientes y reservas del día de ejemplo para que el resumen del panel no aparezca vacío. */
export const DEMO_GUESTS = [
  "Ana Restrepo", "Carlos Mejía", "Lina Torres", "Mateo Vargas", "Sofía Cárdenas", "Daniel Ospina", "Valeria Pardo", "Nicolás Duarte",
  "Juliana Ríos", "Sebastián Mora", "Gabriela Peña", "Esteban Rojas",
];
