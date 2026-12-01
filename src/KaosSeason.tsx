"use client";
/*
 * KaosSeason · temáticas de temporada comunes de Kaoticode (familia Kaos).
 *
 * Una línea en el layout raíz y la web se viste sola según la fecha (hora de
 * España). Pensado para que se note sin agobiar:
 *  - Lo fijo (siempre): guirnalda colgando de la barra de arriba (va DENTRO
 *    de la barra, así se mueve con ella aunque el móvil rebote al hacer
 *    scroll; sin barra, arriba del todo), luz ambiente del color de la
 *    temporada y borde en las tarjetas con `k-season-glow`.
 *  - Lo que se mueve: corazones y confeti caen suaves; murciélagos, copos de
 *    nieve y fuegos artificiales solo ~9 s al entrar, una vez por visita.
 *  - Nada se mueve en zonas de trabajo (carrito, pago, cuenta, admin…) ni con
 *    «reducir movimiento», y nada captura clics.
 *
 *   Halloween     15 oct – 1 nov   murciélagos volando por la pantalla
 *   Navidad       1 dic – 6 ene    copos de nieve (cristales dibujados)
 *   Nochevieja    31 dic – 1 ene   fuegos artificiales
 *   San Valentín  1 – 14 feb       corazones
 *   Carnaval      sáb – mar de Carnaval (según la Pascua)   confeti
 *   Black Friday  lunes – Cyber Monday (solo tiendas)       franja
 *
 * Además pone `data-kaos-season` en <html> y los colores --k-season-1/2:
 * cualquier tarjeta con la clase `k-season-glow` coge el borde de temporada.
 *
 * Para verlo fuera de fecha: ?kaos-season=halloween (navidad, nochevieja,
 * sanvalentin, carnaval, blackfriday, off).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type KaosSeasonId =
  | "halloween"
  | "navidad"
  | "nochevieja"
  | "sanvalentin"
  | "carnaval"
  | "blackfriday";

export const KAOS_SEASONS: Record<KaosSeasonId, { label: string }> = {
  halloween: { label: "Feliz Halloween" },
  navidad: { label: "Feliz Navidad" },
  nochevieja: { label: "Feliz Año Nuevo" },
  sanvalentin: { label: "Feliz San Valentín" },
  carnaval: { label: "¡Carnaval!" },
  blackfriday: { label: "Black Friday" },
};

const DAY = 86_400_000;

/** Domingo de Pascua (algoritmo de Meeus/Jones/Butcher), en UTC. */
function easter(year: number): number {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(year, month - 1, day);
}

/** Viernes negro: el día después del cuarto jueves de noviembre. */
function blackFriday(year: number): number {
  const nov1 = new Date(Date.UTC(year, 10, 1)).getUTCDay();
  const firstThursday = 1 + ((4 - nov1 + 7) % 7);
  return Date.UTC(year, 10, firstThursday + 22);
}

/** Temporada de una fecha (en hora de España); null fuera de temporada. */
export function kaosSeasonFor(date = new Date()): KaosSeasonId | null {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(date)
    .split("-")
    .map(Number);
  const md = m * 100 + d;
  const day = Date.UTC(y, m - 1, d);
  if (md === 1231 || md === 101) return "nochevieja";
  if (md >= 1201 || md <= 106) return "navidad";
  if (md >= 1015 && md <= 1101) return "halloween";
  // Carnaval antes que San Valentín: a veces coinciden y dura solo 4 días.
  const carnivalTuesday = easter(y) - 47 * DAY;
  if (day >= carnivalTuesday - 3 * DAY && day <= carnivalTuesday) return "carnaval";
  if (md >= 201 && md <= 214) return "sanvalentin";
  const bf = blackFriday(y);
  if (day >= bf - 4 * DAY && day <= bf + 3 * DAY) return "blackfriday";
  return null;
}

const DEFAULT_SEASONS: KaosSeasonId[] = [
  "halloween",
  "navidad",
  "nochevieja",
  "sanvalentin",
  "carnaval",
];

const isSeason = (v: string | null): v is KaosSeasonId => !!v && v in KAOS_SEASONS;

export interface KaosSeasonProps {
  /** Fuerza una temporada (o "off" para apagarla en esta web). */
  season?: KaosSeasonId | "off";
  /** Temporadas que celebra esta web. Por defecto todas menos Black Friday (tiendas). */
  seasons?: KaosSeasonId[];
  /** Franja fina de color arriba del todo. Por defecto, sí. */
  ribbon?: boolean;
  /** Animación (murciélagos, nieve…). Por defecto, sí. */
  particles?: boolean;
  /** Rutas (prefijos) sin animación: se queda solo lo fijo. */
  quiet?: string[];
  /**
   * Barra de arriba de la que cuelga la guirnalda (selector CSS). Por defecto
   * la común (`.k-topbar`) o cualquier cosa con `data-kaos-topbar`; la web
   * con cabecera propia pasa la suya. La guirnalda se pinta DENTRO de esa
   * barra, colgando de su borde. Sin barra visible, va fija arriba del todo.
   */
  under?: string;
}

/** Barras de las que cuelga la guirnalda si la web no dice otra. */
export const KAOS_SEASON_UNDER = ".k-topbar, [data-kaos-topbar]";

/** Zonas de trabajo: carrito, pago, cuenta, admin y accesos. */
export const KAOS_SEASON_QUIET = [
  "/admin",
  "/cart",
  "/guest-cart",
  "/checkout",
  "/pay",
  "/payment",
  "/order",
  "/user",
  "/account",
  "/cuenta",
  "/profile",
  "/perfil",
  "/settings",
  "/signin",
  "/signup",
  "/login",
  "/register",
  "/dashboard",
  "/panel",
];

const isQuietPath = (path: string, quiet: string[]) =>
  quiet.some((p) => path === p || path.startsWith(`${p}/`));

/** Ruta actual sin depender del router de cada web (se mira cada segundo). */
function usePath(): string {
  const [path, setPath] = useState("");
  useEffect(() => {
    const read = () => setPath(window.location.pathname);
    read();
    const id = window.setInterval(read, 800);
    window.addEventListener("popstate", read);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("popstate", read);
    };
  }, []);
  return path;
}

/** Las animaciones de entrada (murciélagos, fuegos) salen una vez por visita. */
function introSeen(id: KaosSeasonId): boolean {
  try {
    return window.sessionStorage.getItem(`kaos-season-intro:${id}`) === "1";
  } catch {
    return false;
  }
}

function markIntro(id: KaosSeasonId): void {
  try {
    window.sessionStorage.setItem(`kaos-season-intro:${id}`, "1");
  } catch {
    /* sin almacenamiento: saldrá en cada carga, sin más */
  }
}

export default function KaosSeason({
  season,
  seasons = DEFAULT_SEASONS,
  ribbon = true,
  particles = true,
  quiet = KAOS_SEASON_QUIET,
  under = KAOS_SEASON_UNDER,
}: KaosSeasonProps): React.ReactNode {
  const [active, setActive] = useState<KaosSeasonId | null>(null);
  const [calm, setCalm] = useState(false);
  const [forcedIntro, setForcedIntro] = useState(false);
  const [intro, setIntro] = useState<"pending" | "playing" | "done">("pending");
  const path = usePath();
  const endIntro = useCallback(() => setIntro("done"), []);
  const seasonsKey = seasons.join();

  useEffect(() => {
    const forced = new URLSearchParams(window.location.search).get("kaos-season");
    let id: KaosSeasonId | null;
    if (forced === "off" || season === "off") id = null;
    else if (isSeason(forced)) id = forced;
    else if (season) id = season;
    else {
      const auto = kaosSeasonFor();
      id = auto && seasonsKey.split(",").includes(auto) ? auto : null;
    }
    setActive(id);
    setForcedIntro(isSeason(forced));
    setCalm(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const root = document.documentElement;
    if (id) root.dataset.kaosSeason = id;
    else delete root.dataset.kaosSeason;
    return () => {
      delete root.dataset.kaosSeason;
    };
  }, [season, seasonsKey]);

  const hasIntro = active === "halloween" || active === "navidad" || active === "nochevieja";
  const quietHere = !path || isQuietPath(path, quiet);

  // La entrada arranca en la primera página «normal» de la visita.
  useEffect(() => {
    if (!active || !hasIntro || intro !== "pending" || quietHere || calm || !particles) return;
    if (!forcedIntro && introSeen(active)) {
      setIntro("done");
      return;
    }
    markIntro(active);
    setIntro("playing");
  }, [active, hasIntro, intro, quietHere, calm, particles, forcedIntro]);

  if (!active) return null;
  const motion = particles && !calm && !quietHere;

  return (
    <>
      {ribbon && <Garland season={active} under={under} />}
      <div className={`k-season-ambient k-season-ambient--${active}`} aria-hidden />
      {intro === "playing" && active === "halloween" && <Bats onDone={endIntro} />}
      {intro === "playing" && active === "navidad" && <Snow onDone={endIntro} />}
      {intro === "playing" && active === "nochevieja" && <Fireworks onDone={endIntro} />}
      {motion && active === "sanvalentin" && <Falling kind="heart" count={12} />}
      {motion && active === "carnaval" && <Falling kind="confetti" count={22} />}
      {motion && active === "nochevieja" && <Falling kind="confetti" count={10} />}
    </>
  );
}

/* ---------------------------------------------------------------------- */
/* Guirnalda fija arriba: banderines, luces o corazones según la fecha.     */
/* ---------------------------------------------------------------------- */
const GARLAND: Record<KaosSeasonId, { kind: "flag" | "bulb" | "heart"; colors: string[] }> = {
  halloween: { kind: "flag", colors: ["#ff7a1a", "#9b4dff", "#7ed957", "#9b4dff"] },
  navidad: { kind: "bulb", colors: ["#ff3b4e", "#ffd23f", "#2ecc71", "#4da3ff", "#ff9f1c"] },
  nochevieja: { kind: "flag", colors: ["#ffd23f", "#f4f1e8", "#c9a227", "#b8bcc6"] },
  sanvalentin: { kind: "heart", colors: ["#ff4f86", "#ff8fb1", "#c2185b"] },
  carnaval: { kind: "flag", colors: ["#ff6b6b", "#ffd93d", "#6bcb77", "#4d96ff", "#b76cfd"] },
  blackfriday: { kind: "flag", colors: ["#ffd400", "#111"] },
};

/** Alto del dibujo de la guirnalda (cable + lo que cuelga). */
const GARLAND_H = 28;

/**
 * Un tramo de guirnalda en SVG (se repite en horizontal como fondo): un cable
 * que se comba entre dos ganchos y, colgando de él, bombillas, banderines o
 * corazones, cada uno a la altura del cable e inclinado como él.
 */
function garlandSvg(kind: "flag" | "bulb" | "heart", colors: string[], dim = false): string {
  const step = 28;
  const w = step * colors.length;
  // Cable: parábola con los ganchos arriba (y = 2) y la panza en medio (y = 10).
  const sag = (x: number) => 2 + 8 * (1 - (2 * x / w - 1) ** 2);
  const tilt = (x: number) => (Math.atan((-16 * (2 * x / w - 1)) / w) * 180) / Math.PI;
  const wire = dim ? "" : `<path d="M0 2Q${w / 2} 18 ${w} 2" fill="none" stroke="#1f231f" stroke-width="1.6"/><path d="M0 1.4Q${w / 2} 17.4 ${w} 1.4" fill="none" stroke="#5c6658" stroke-width=".6" opacity=".7"/>`;
  const shapes = colors
    .map((c, i) => {
      const x = i * step + step / 2;
      const y = sag(x);
      const r = tilt(x) * 0.8;
      const at = (inner: string) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(1)})">${inner}</g>`;
      if (kind === "flag") {
        return dim ? "" : at(`<path d="M-11 0H11L0 15Z" fill="${c}" stroke="rgba(0,0,0,.4)" stroke-width=".8"/><path d="M-11 0H11L9 2H-9Z" fill="#fff" opacity=".25"/>`);
      }
      if (kind === "heart") {
        return dim ? "" : at(`<path d="M0 3V5" stroke="#1f231f" stroke-width="1"/><path transform="translate(-7 5)" d="M7 12C-2 6 1-1 7 3c6-4 9 3 0 9z" fill="${c}"/>`);
      }
      if (dim) {
        // Capa de parpadeo: apaga una de cada dos bombillas.
        return i % 2 ? at(`<ellipse cx="0" cy="10.5" rx="4.6" ry="6.2" fill="#262626" opacity=".78"/>`) : "";
      }
      return at(
        `<ellipse cx="0" cy="11" rx="7.5" ry="9" fill="${c}" opacity=".35" filter="url(#g)"/>` +
          `<rect x="-2.6" y="0" width="5.2" height="4.6" rx="1" fill="#2e332e"/>` +
          `<ellipse cx="0" cy="10.5" rx="4.6" ry="6.2" fill="${c}"/>` +
          `<ellipse cx="-1.6" cy="8.4" rx="1.3" ry="2.2" fill="#fff" opacity=".55"/>`,
      );
    })
    .join("");
  const defs = kind === "bulb" && !dim ? '<defs><filter id="g"><feGaussianBlur stdDeviation="2"/></filter></defs>' : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${GARLAND_H}" viewBox="0 0 ${w} ${GARLAND_H}">${defs}${wire}${shapes}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * La barra de la que cuelga la guirnalda: la primera visible pegada arriba.
 * Se vuelve a buscar cada poco, porque cada página monta la suya.
 */
function useBar(selector: string): HTMLElement | null {
  const [bar, setBar] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const find = () => {
      let found: HTMLElement | null = null;
      for (const el of Array.from(document.querySelectorAll<HTMLElement>(selector))) {
        const r = el.getBoundingClientRect();
        if (r.height > 0 && r.width > 0 && r.top <= 4) {
          found = el;
          break;
        }
      }
      // La guirnalda se coloca respecto a la barra: necesita que no sea `static`.
      if (found && getComputedStyle(found).position === "static") found.style.position = "relative";
      setBar((cur) => (cur === found ? cur : found));
    };
    find();
    const id = window.setInterval(find, 700);
    window.addEventListener("resize", find);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("resize", find);
    };
  }, [selector]);
  return bar;
}

/**
 * Guirnalda: un único elemento con el dibujo repetido (sin animar cada pieza,
 * para que el scroll vaya fino en móvil). Con barra, va DENTRO de ella
 * (portal), colgando de su borde de abajo: se mueve con la barra en todo
 * momento, también cuando el iPhone rebota al hacer scroll, y nunca la tapa.
 * Sin barra, fija arriba. En Navidad, una capa encima apaga y enciende la
 * mitad de las luces.
 */
function Garland({ season, under }: { season: KaosSeasonId; under: string }) {
  const { kind, colors } = GARLAND[season];
  const bar = useBar(under);
  const el = (
    <div
      className={`k-season-garland k-season-garland--${kind}${bar ? " is-docked" : ""}`}
      style={{ backgroundImage: garlandSvg(kind, colors) }}
      title={KAOS_SEASONS[season].label}
      aria-hidden
    >
      {kind === "bulb" && (
        <span
          className="k-season-garland__twinkle"
          style={{ backgroundImage: garlandSvg(kind, colors, true) }}
        />
      )}
    </div>
  );
  return bar ? createPortal(el, bar) : el;
}

/* ---------------------------------------------------------------------- */
/* Caída suave (corazones, confeti): solo CSS, posiciones fijas.           */
/* ---------------------------------------------------------------------- */
const CONFETTI = ["#ff6b6b", "#ffd93d", "#6bcb77", "#4d96ff", "#ff9f1c", "#b76cfd", "#00c2a8"];

function Falling({ kind, count }: { kind: "heart" | "confetti"; count: number }) {
  return (
    <div className={`k-season k-season--${kind}`} aria-hidden>
      {Array.from({ length: count }, (_, i) => {
        const style = {
          left: `${(i * 37 + 11) % 100}%`,
          animationDelay: `${-((i * 1.9) % 14)}s`,
          animationDuration: `${12 + ((i * 7) % 9)}s`,
          "--k-s": `${0.6 + ((i * 13) % 10) / 12}`,
          "--k-c": CONFETTI[i % CONFETTI.length],
          "--k-sway": `${((i * 29) % 60) - 30}px`,
        } as React.CSSProperties;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: partículas decorativas fijas
          <span key={i} className="k-season__p" style={style}>
            {kind === "heart" ? "♥" : null}
          </span>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------------- */
/* Navidad: copos de nieve dibujados, ~9 s al entrar, como los murciélagos. */
/* ---------------------------------------------------------------------- */
/** Un brazo del cristal: eje, dos pares de ramas y la punta en flecha. */
const FLAKE_ARM = "M0 0V-10.5M0-3.6l-2.6-2.4M0-3.6l2.6-2.4M0-6.9l-2-1.9M0-6.9l2-1.9M0-9.4l-1.1-1M0-9.4l1.1-1";
/** Estrella sencilla: brazos con una sola rama, más fina. */
const STAR_ARM = "M0 0V-10M0-5.6l-2.4-2.3M0-5.6l2.4-2.3";

const arms = (d: string) =>
  [0, 60, 120, 180, 240, 300].map((a) => `<path transform="rotate(${a})" d="${d}"/>`).join("");

/**
 * Las dos formas, una vez, como símbolos: cada copo es un `<use>` (barato) y
 * no 40 copias del dibujo.
 */
const FLAKE_DEFS =
  `<symbol id="k-flake-crystal" viewBox="-12 -12 24 24"><g fill="none" stroke="#fff" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">${arms(FLAKE_ARM)}<path d="M0-2.2 1.9-1.1V1.1L0 2.2-1.9 1.1V-1.1Z" stroke-width="1"/></g></symbol>` +
  `<symbol id="k-flake-star" viewBox="-12 -12 24 24"><g fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round">${arms(STAR_ARM)}</g><circle r="1.5" fill="#fff"/></symbol>`;

type Flake = {
  kind: "crystal" | "star" | "dot";
  left: number;
  size: number;
  /** Segundos que tarda en cruzar la pantalla. */
  dur: number;
  /** Ya va por aquí al empezar (s): la pantalla arranca con nieve, no vacía. */
  ahead: number;
  /** Vueltas de la animación: las justas para acabar pasados ~9 s. */
  loops: number;
  sway: number;
  spin: number;
  alpha: number;
};

/** Copos fijos para cada carga (posición, tamaño, giro), sin `Math.random` en el render. */
function makeFlakes(count: number, stay: number): Flake[] {
  return Array.from({ length: count }, (_, i) => {
    const r = (n: number) => ((i * n + 7) % 97) / 97;
    const depth = r(31); // 0 lejos · 1 cerca
    const kind: Flake["kind"] = i % 5 === 0 ? "dot" : i % 5 === 1 || i % 5 === 3 ? "crystal" : "star";
    const size = kind === "dot" ? 4 + depth * 6 : 9 + depth * 15;
    // Los de cerca caen antes: así hay profundidad sin ningún desenfoque.
    const dur = 7.5 - depth * 2.5 + r(13) * 1.2;
    const ahead = r(53) * dur;
    return {
      kind,
      left: (i * 37 + 11) % 100,
      size,
      dur,
      ahead,
      // Redondeando, unos acaban un poco antes y otros un poco después: la
      // nevada amaina poco a poco en vez de cortarse de golpe.
      loops: Math.max(1, Math.round((stay / 1000 + ahead) / dur)),
      sway: Math.round((r(29) - 0.5) * 70),
      spin: (i % 2 ? 1 : -1) * (120 + Math.round(r(17) * 240)),
      alpha: 0.55 + depth * 0.4,
    };
  });
}

/**
 * Nieve de verdad durante ~9 s: cristales de seis brazos, estrellas y copos
 * redondos, a tres profundidades (los de cerca, más grandes, más rápidos y más
 * blancos). Solo CSS: cada copo da las vueltas justas para salir por abajo
 * hacia los ~9 s, así que la nevada amaina sola, sin cortes.
 */
function Snow({ amount = 42, stay = 9000, onDone }: { amount?: number; stay?: number; onDone: () => void }) {
  const [flakes] = useState(() => makeFlakes(amount, stay));
  useEffect(() => {
    const end = Math.max(...flakes.map((f) => f.loops * f.dur - f.ahead));
    const t = window.setTimeout(onDone, end * 1000 + 300);
    return () => window.clearTimeout(t);
  }, [flakes, onDone]);

  return (
    <div className="k-season k-season--snow" aria-hidden>
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: dibujo propio, fijo */}
      <svg className="k-season__defs" aria-hidden dangerouslySetInnerHTML={{ __html: FLAKE_DEFS }} />
      {flakes.map((f, i) => {
        const style = {
          left: `${f.left}%`,
          width: `${f.size}px`,
          height: `${f.size}px`,
          opacity: f.alpha,
          animationDuration: `${f.dur}s`,
          animationDelay: `${-f.ahead}s`,
          animationIterationCount: f.loops,
          "--k-sway": `${f.sway}px`,
          "--k-spin": `${f.spin}deg`,
        } as React.CSSProperties;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: copos decorativos fijos
          <span key={i} className={`k-season__flake is-${f.kind}`} style={style}>
            {f.kind !== "dot" && (
              <svg viewBox="-12 -12 24 24">
                <use href={`#k-flake-${f.kind}`} />
              </svg>
            )}
          </span>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------------- */
/* Halloween: murciélagos que revolotean por la pantalla.                  */
/* ---------------------------------------------------------------------- */
const BAT_PATH =
  "M32 14c-2-4-4-5-6-5 1 2 1 3 0 4-3-3-8-5-14-4 4 2 6 5 6 8-3-2-7-2-10 0 5 1 9 4 11 9 3-3 7-4 10-3l3 4 3-4c3-1 7 0 10 3 2-5 6-8 11-9-3-2-7-2-10 0 0-3 2-6 6-8-6-1-11 1-14 4-1-1-1-2 0-4-2 0-4 1-6 5z";

/** Revolotean ~9 s y se marchan volando fuera de la pantalla. */
function Bats({ amount = 7, stay = 9000, onDone }: { amount?: number; stay?: number; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const els = Array.from(box.children) as HTMLElement[];
    let w = window.innerWidth;
    let h = window.innerHeight;
    const W = 48;
    const H = 26;
    const bats = els.map((el) => ({
      el,
      x: Math.random() * w,
      y: Math.random() * h * 0.7,
      tx: Math.random() * w,
      ty: Math.random() * h,
      dx: 0,
      dy: 0,
      timer: 0.5 + Math.random() * 1.5,
    }));
    let last = performance.now();
    const start = last;
    let leaving = false;
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!leaving && now - start > stay) {
        leaving = true;
        // Cada uno se va por el lado que tiene más cerca (o por arriba).
        for (const b of bats) {
          const toLeft = b.x < w / 2;
          b.tx = toLeft ? -W * 4 : w + W * 4;
          b.ty = b.y < h / 2 ? -H * 6 : b.y;
          b.timer = 99;
        }
      }
      let inside = 0;
      for (const b of bats) {
        const lx = b.tx - b.x;
        const ly = b.ty - b.y;
        const len = Math.max(1, Math.hypot(lx, ly));
        b.dx += ((7 * lx) / len - b.dx) * dt * 1.8;
        b.dy += ((7 * ly) / len - b.dy) * dt * 1.8;
        const speed = leaving ? 45 : 25;
        b.x += b.dx * dt * speed;
        b.y += b.dy * dt * speed;
        if (!leaving) {
          b.x = Math.max(-W, Math.min(w, b.x));
          b.y = Math.max(-H, Math.min(h, b.y));
        }
        if (b.x > -W * 2 && b.x < w + W && b.y > -H * 3 && b.y < h + H) inside++;
        b.timer -= dt;
        if (!leaving && b.timer < 0) {
          b.tx = Math.random() * w;
          b.ty = Math.random() * h;
          b.timer = 1 + Math.random() * 2;
        }
        b.el.style.transform = `translate3d(${b.x}px, ${b.y}px, 0) scaleX(${b.dx < 0 ? -1 : 1})`;
      }
      if (leaving && inside === 0) {
        onDone();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    const onResize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [stay, onDone]);

  return (
    <div ref={ref} className="k-season k-season--bats" aria-hidden>
      {Array.from({ length: amount }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: murciélagos decorativos fijos
        <span key={i} className="k-season__bat">
          <svg viewBox="0 0 64 32" style={{ animationDelay: `${-i * 0.07}s` }}>
            <path d={BAT_PATH} />
          </svg>
        </span>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------------- */
/* Nochevieja: unos pocos fuegos artificiales, de vez en cuando.          */
/* ---------------------------------------------------------------------- */
/** Unas cuantas tracas al entrar (~9 s) y fuera. */
function Fireworks({ stay = 9000, onDone }: { stay?: number; onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    type P = { x: number; y: number; vx: number; vy: number; a: number; c: string };
    let parts: P[] = [];
    const burst = () => {
      if (document.hidden) return;
      const x = window.innerWidth * (0.15 + Math.random() * 0.7);
      const y = window.innerHeight * (0.12 + Math.random() * 0.35);
      const c = CONFETTI[Math.floor(Math.random() * CONFETTI.length)];
      for (let i = 0; i < 46; i++) {
        const ang = (i / 46) * Math.PI * 2;
        const sp = 1.5 + Math.random() * 2.5;
        parts.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, a: 1, c });
      }
    };
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      if (now - start > stay && parts.length === 0) {
        onDone();
        return;
      }
      parts = parts.filter((p) => p.a > 0.02);
      for (const p of parts) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.035;
        p.vx *= 0.985;
        p.a -= 0.012;
        ctx.globalAlpha = p.a;
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    burst();
    const timer = window.setInterval(() => {
      if (performance.now() - start < stay - 1500) burst();
    }, 1800);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(timer);
      window.removeEventListener("resize", resize);
    };
  }, [stay, onDone]);

  return <canvas ref={ref} className="k-season k-season--fireworks" aria-hidden />;
}
