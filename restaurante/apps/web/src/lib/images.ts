/** Fotos de demostración de Unsplash (licencia libre), servidas desde su CDN como en la tienda. */
const u = (id: string, w: number, h: number) => `https://images.unsplash.com/${id}?auto=format&q=80&fit=crop&w=${w}&h=${h}`;

export const DEMO_IMAGES = {
  hero: u("photo-1544025162-d76694265947", 2000, 1300),
  cafe: u("photo-1509042239860-f550ce710b93", 900, 1100),
  lunch: u("photo-1546069901-ba9599a7e63c", 900, 1100),
  dinner: u("photo-1414235077428-338989a2e8c0", 900, 1100),
  dish: u("photo-1504674900247-0877df9cc836", 900, 700),
};
