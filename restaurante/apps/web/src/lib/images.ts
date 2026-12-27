/** Fotos de demostración de Unsplash (licencia libre), servidas desde su CDN como en la tienda. */
const u = (id: string, w: number, h: number) => `https://images.unsplash.com/${id}?auto=format&q=80&fit=crop&w=${w}&h=${h}`;

/** Vista previa al compartir un enlace cuando la página no tiene foto propia (proporción 1.91:1 de Open Graph). */
export const SHARE_IMAGE = u("photo-1544025162-d76694265947", 1200, 630);

export const DEMO_IMAGES = {
  hero: u("photo-1544025162-d76694265947", 2000, 1300),
  cafe: u("photo-1509042239860-f550ce710b93", 900, 1100),
  lunch: u("photo-1546069901-ba9599a7e63c", 900, 1100),
  dinner: u("photo-1414235077428-338989a2e8c0", 900, 1100),
  dish: u("photo-1504674900247-0877df9cc836", 900, 700),
  interior: u("photo-1517248135467-4c7edcad34c4", 1400, 1000),
  kitchen: u("photo-1559339352-11d035aa65de", 1200, 1500),
};
