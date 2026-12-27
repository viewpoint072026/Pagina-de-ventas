/**
 * Abre Casa Leña en Windows: enciende la base de datos, la API y el sitio, y abre el navegador.
 *   node.exe iniciar.js            → abre la página y la deja encendida hasta presionar Enter o cerrar la ventana
 *   node.exe iniciar.js --cerrar   → cierra la que esté encendida (lo usa el instalador)
 * Todo escucha solo en este computador (127.0.0.1 o ::1). Los datos quedan en ..\datos y sobreviven a una actualización.
 */
const { spawn, spawnSync } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const net = require("node:net");
const path = require("node:path");

const BASE = path.join(__dirname, "..");
const DATOS = process.env.CASALENA_DATOS || path.join(BASE, "datos");
const PG = path.join(BASE, "postgres", "bin");
const PGDATA = path.join(DATOS, "base");
const REGISTROS = path.join(DATOS, "registros");
const EN_USO = path.join(DATOS, "en-uso.json");
const PEDIR_CIERRE = path.join(DATOS, "cerrar");
const ESTADO = path.join(DATOS, "estado.json");

// Quedan dentro del sitio compilado: no se pueden cambiar aquí sin volver a construir el instalador.
const SITIO = "http://localhost:3001";
const API = "http://localhost:4001";
const ADMIN = { email: "admin@casalena.example.co", clave: "CasaLena2026" };

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const leer = (archivo, porDefecto) => (fs.existsSync(archivo) ? JSON.parse(fs.readFileSync(archivo, "utf8")) : porDefecto);
const guardar = (archivo, datos) => fs.writeFileSync(archivo, JSON.stringify(datos, null, 2));
const exe = (nombre) => path.join(PG, `${nombre}.exe`);
const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });

class Aviso extends Error {}

const hijos = [];
let cerrando = false;

function vivo(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === "EPERM";
  }
}

async function responde(url) {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(3000) })).ok;
  } catch {
    return false;
  }
}

function puertoLibre(puerto) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once("error", () => resolve(null));
    s.listen(puerto, "127.0.0.1", () => {
      const usado = s.address().port;
      s.close(() => resolve(usado));
    });
  });
}

function correr(programa, args, registro) {
  const salida = fs.openSync(path.join(REGISTROS, registro), "a");
  const r = spawnSync(programa, args, { stdio: ["ignore", salida, salida] });
  fs.closeSync(salida);
  if (r.error) throw r.error;
  return r.status;
}

const baseEncendida = () => fs.existsSync(PGDATA) && spawnSync(exe("pg_ctl"), ["status", "-D", PGDATA], { stdio: "ignore" }).status === 0;
const apagarBase = () => baseEncendida() && correr(exe("pg_ctl"), ["stop", "-D", PGDATA, "-m", "fast", "-w", "-t", "20"], "base.log");

function abrirNavegador() {
  if (process.env.CASALENA_SIN_NAVEGADOR) return;
  spawn("rundll32.exe", ["url.dll,FileProtocolHandler", SITIO], { stdio: "ignore", detached: true }).unref();
}

/** Clave de la base y firma de las sesiones: propias de cada computador. */
function secretos() {
  const archivo = path.join(DATOS, "secretos.json");
  if (!fs.existsSync(archivo)) guardar(archivo, { base: crypto.randomBytes(24).toString("hex"), sesiones: crypto.randomBytes(32).toString("hex") });
  return leer(archivo);
}

/** Enciende PostgreSQL (la primera vez crea la base) y devuelve el puerto. */
async function encenderBase(clave) {
  if (!fs.existsSync(PGDATA)) {
    // Se crea aparte y se renombra al final: si se interrumpe, la próxima vez empieza de nuevo.
    const nueva = `${PGDATA}-nueva`;
    const archivoClave = path.join(DATOS, "clave.tmp");
    fs.rmSync(nueva, { recursive: true, force: true });
    fs.writeFileSync(archivoClave, clave);
    const codigo = correr(exe("initdb"), ["-D", nueva, "-U", "casalena", "-A", "scram-sha-256", `--pwfile=${archivoClave}`, "-E", "UTF8", "--locale=C", "--locale-provider=icu", "--icu-locale=es-CO"], "base.log");
    fs.rmSync(archivoClave, { force: true });
    if (codigo !== 0) throw new Error("No se pudo crear la base de datos.");
    fs.renameSync(nueva, PGDATA);
  }
  // Si quedó encendida tras un cierre brusco, se reinicia para partir de un estado conocido.
  apagarBase();
  const puerto = (await puertoLibre(54329)) ?? (await puertoLibre(0));
  const codigo = correr(exe("pg_ctl"), ["start", "-D", PGDATA, "-w", "-t", "60", "-l", path.join(REGISTROS, "postgres.log"), "-o", `-p ${puerto} -c listen_addresses=127.0.0.1`], "base.log");
  if (codigo !== 0) throw new Error("No se pudo encender la base de datos.");
  return puerto;
}

/** Crea la base y aplica las migraciones que falten (las mismas de Prisma, sin llevar su CLI en el instalador). */
async function prepararTablas(conexion) {
  const { Client } = require("pg");
  const servidor = new Client({ ...conexion, database: "postgres" });
  await servidor.connect();
  if (!(await servidor.query("SELECT 1 FROM pg_database WHERE datname = 'casalena'")).rowCount) await servidor.query("CREATE DATABASE casalena");
  await servidor.end();

  const base = new Client({ ...conexion, database: "casalena" });
  await base.connect();
  await base.query('CREATE TABLE IF NOT EXISTS "_instalador_migraciones" (nombre text PRIMARY KEY, aplicada timestamptz NOT NULL DEFAULT now())');
  const hechas = new Set((await base.query('SELECT nombre FROM "_instalador_migraciones"')).rows.map((r) => r.nombre));
  const carpeta = path.join(__dirname, "api", "prisma", "migrations");
  for (const nombre of fs.readdirSync(carpeta).sort()) {
    const sql = path.join(carpeta, nombre, "migration.sql");
    if (hechas.has(nombre) || !fs.existsSync(sql)) continue;
    // Una sola consulta: PostgreSQL la aplica completa o no aplica nada.
    await base.query(`${fs.readFileSync(sql, "utf8")}\n;INSERT INTO "_instalador_migraciones" (nombre) VALUES ('${nombre}');`);
  }
  await base.end();
}

function correrApi(args, env) {
  const salida = fs.openSync(path.join(REGISTROS, "contenido.log"), "a");
  const r = spawnSync(process.execPath, args, { cwd: path.join(__dirname, "api"), env, stdio: ["ignore", salida, salida] });
  fs.closeSync(salida);
  if (r.status !== 0) throw new Error("No se pudo cargar el contenido de ejemplo.");
}

function cargarContenido(env) {
  const estado = leer(ESTADO, {});
  if (!estado.contenido) {
    correrApi(["dist/scripts/seed.js"], env);
    correrApi(["dist/scripts/create-admin.js", ADMIN.email, ADMIN.clave, "Administrador", "Local"], env);
  } else if (estado.dia !== hoy()) {
    correrApi(["-e", "require('./dist/scripts/seed.js').refreshDemoDay().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); })"], env);
  }
  guardar(ESTADO, { contenido: true, dia: hoy() });
}

function encender(nombre, carpeta, script, env) {
  const salida = fs.openSync(path.join(REGISTROS, `${nombre}.log`), "w");
  const hijo = spawn(process.execPath, [script], { cwd: path.join(__dirname, carpeta), env, stdio: ["ignore", salida, salida] });
  fs.closeSync(salida);
  hijo.once("exit", () => {
    if (!cerrando) cerrar(1, `Se detuvo una parte de la página (${nombre}).`);
  });
  hijos.push(hijo);
}

async function esperar(url, segundos) {
  for (let i = 0; i < segundos * 2 && !cerrando; i++) {
    if (await responde(url)) return;
    await espera(500);
  }
  if (!cerrando) throw new Error(`No respondió ${url}`);
}

/**
 * El sitio se compila sin la API: cada página nace con datos de respaldo y toma los reales después de su
 * primera visita. Aquí se visitan antes de que lo haga la persona.
 */
async function calentar(rutas, vueltas) {
  for (let v = 0; v < vueltas; v++) {
    const cola = [...rutas];
    await Promise.all([1, 2, 3, 4].map(async () => {
      while (cola.length && !cerrando) await fetch(SITIO + cola.shift(), { signal: AbortSignal.timeout(20_000) }).then((r) => r.arrayBuffer()).catch(() => {});
    }));
    if (v < vueltas - 1) await espera(1500);
  }
}

async function calentarTodo() {
  for (let v = 0; v < 2 && !cerrando; v++) {
    const mapa = await fetch(`${SITIO}/sitemap.xml`).then((r) => r.text()).catch(() => "");
    await calentar([...mapa.matchAll(/<loc>([^<]*)/g)].map((m) => new URL(m[1]).pathname), 2);
  }
}

function cerrar(codigo, mensaje) {
  if (cerrando) return;
  cerrando = true;
  if (mensaje) console.log(`\n  ${mensaje}\n  Los detalles quedaron en: ${REGISTROS}`);
  else console.log("\n  Cerrando Casa Leña...");
  for (const h of hijos) h.kill();
  try {
    apagarBase();
  } catch {}
  fs.rmSync(EN_USO, { force: true });
  fs.rmSync(PEDIR_CIERRE, { force: true });
  if (codigo && process.stdin.isTTY) {
    console.log("\n  Presiona Enter para cerrar esta ventana.");
    process.stdin.resume();
    process.stdin.once("data", () => process.exit(codigo));
  } else process.exit(codigo);
}

async function pedirCierre() {
  const enUso = leer(EN_USO, null);
  if (enUso && vivo(enUso.pid)) {
    fs.writeFileSync(PEDIR_CIERRE, "");
    for (let i = 0; i < 60 && fs.existsSync(EN_USO); i++) await espera(500);
  }
  apagarBase();
  fs.rmSync(PEDIR_CIERRE, { force: true });
}

async function iniciar() {
  process.title = "Casa Leña";
  console.log("\n  CASA LEÑA\n  ---------");
  if ((await responde(`${API}/health`)) && (await responde(SITIO))) {
    console.log("  La página ya estaba abierta. La muestro en tu navegador.");
    abrirNavegador();
    return espera(3000);
  }
  for (const p of [3001, 4001]) {
    if (!(await puertoLibre(p))) throw new Aviso(`Otro programa de este computador está usando el puerto ${p}. Ciérralo o reinicia el computador y vuelve a abrir Casa Leña.`);
  }
  fs.mkdirSync(REGISTROS, { recursive: true });
  fs.rmSync(PEDIR_CIERRE, { force: true });
  guardar(EN_USO, { pid: process.pid });

  for (const senal of ["SIGINT", "SIGHUP", "SIGBREAK", "SIGTERM"]) process.on(senal, () => cerrar(0));
  setInterval(() => fs.existsSync(PEDIR_CIERRE) && cerrar(0), 1000);

  const primeraVez = !leer(ESTADO, {}).contenido;
  console.log(primeraVez ? "  Preparando la página por primera vez. Puede tardar un par de minutos..." : "  Abriendo la página...");

  const { base, sesiones } = secretos();
  const puerto = await encenderBase(base);
  await prepararTablas({ host: "127.0.0.1", port: puerto, user: "casalena", password: base });

  const comun = { ...process.env, NEXT_TELEMETRY_DISABLED: "1", NODE_USE_SYSTEM_CA: "1" };
  const envApi = {
    ...comun,
    NODE_ENV: "development",
    HOST: "127.0.0.1",
    PORT: "4001",
    DATABASE_URL: `postgresql://casalena:${base}@127.0.0.1:${puerto}/casalena?schema=public`,
    WEB_ORIGIN: SITIO,
    API_PUBLIC_URL: API,
    JWT_ACCESS_SECRET: sesiones,
    MAIL_DRIVER: "console",
    STORAGE_LOCAL_DIR: path.join(DATOS, "fotos"),
  };
  cargarContenido(envApi);
  if (cerrando) return;
  encender("api", "api", "dist/main.js", envApi);
  await esperar(`${API}/health`, 60);
  // HOSTNAME debe ser localhost: con 127.0.0.1 Next toma las reescrituras de idioma como otro sitio y redirige sin fin.
  encender("sitio", path.join("sitio", "apps", "web"), "server.js", { ...comun, NODE_ENV: "production", HOSTNAME: "localhost", PORT: "3001", API_INTERNAL_URL: "http://127.0.0.1:4001" });
  await esperar(SITIO, 60);
  await calentar(["/", "/menu", "/reservas", "/pedidos", "/eventos", "/en"], primeraVez ? 3 : 2);
  if (cerrando) return;

  abrirNavegador();
  console.log(`
  Lista. La página está abierta en tu navegador:

     Página:  ${SITIO}
     Panel:   ${SITIO}/admin
     Correo:  ${ADMIN.email}
     Clave:   ${ADMIN.clave}  (si no la has cambiado)

  Deja esta ventana abierta mientras la usas (puedes minimizarla).
  Para cerrar la página, presiona Enter aquí.
`);
  if (process.stdin.isTTY) {
    process.stdin.resume();
    process.stdin.once("data", () => cerrar(0));
  }
  calentarTodo().catch(() => {});
}

(process.argv.includes("--cerrar") ? pedirCierre() : iniciar()).then(
  () => (process.argv.includes("--cerrar") || !hijos.length) && process.exit(0),
  (e) => {
    if (!(e instanceof Aviso) && fs.existsSync(REGISTROS)) fs.appendFileSync(path.join(REGISTROS, "inicio.log"), `${new Date().toISOString()} ${e.stack}\n`);
    if (e instanceof Aviso) {
      console.log(`\n  ${e.message}\n`);
      if (process.stdin.isTTY) {
        console.log("  Presiona Enter para cerrar esta ventana.");
        process.stdin.resume();
        process.stdin.once("data", () => process.exit(1));
      } else process.exit(1);
    } else cerrar(1, `No se pudo abrir la página. ${e.message}`);
  },
);
