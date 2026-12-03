/**
 * Fotos del móvil que se puedan subir.
 *
 * La galería del móvil da a menudo WEBP (capturas, WhatsApp), HEIC/HEIF
 * (cámaras de iPhone y Samsung), fotos sin tipo (Google Fotos) o fotos
 * enormes, y el servidor solo acepta JPG/PNG pequeños. Lo que no lo sea se
 * pasa aquí a JPG en el navegador, girado según la cámara y con el lado mayor
 * limitado. Los vídeos y lo que no es imagen se devuelven tal cual.
 *
 * Copiado como imagenSubible.ts en las webs que no usan Kaos: copia los cambios.
 */

export interface OpcionesImagen {
  /** Tipos que el servidor acepta sin tocar (por defecto JPG y PNG). */
  tipos?: string[];
  /** Tamaño máximo en bytes (por defecto 5 MB). */
  maxBytes?: number;
  /** Lado mayor en píxeles (por defecto 2048). */
  lado?: number;
}

const EXT_IMAGEN = /\.(jpe?g|png|webp|gif|avif|heic|heif|bmp|tiff?)$/i;
const EXT_HEIC = /\.(heic|heif)$/i;

/** ¿Es una imagen? (mira el tipo y, si no viene o es genérico, la extensión). */
export function esImagen(file: File): boolean {
  if (file.type.startsWith("image/")) return true;
  if (file.type && file.type !== "application/octet-stream") return false;
  return EXT_IMAGEN.test(file.name) || !/\.[a-z0-9]{2,5}$/i.test(file.name);
}

/** HEIC/HEIF por el tipo, la extensión o el contenido («ftypheic», «ftypmif1»…). */
async function esHeic(file: File): Promise<boolean> {
  if (/hei[cf]/i.test(file.type) || EXT_HEIC.test(file.name)) return true;
  try {
    const b = new Uint8Array(await file.slice(4, 12).arrayBuffer());
    const t = String.fromCharCode(...b);
    return t.startsWith("ftyp") && /^(hei[cmsx]|hev[cmsx]|mif1|msf1)$/.test(t.slice(4));
  } catch {
    return false;
  }
}

type Abierta = { img: CanvasImageSource; w: number; h: number; cerrar: () => void };

async function abrir(blob: Blob): Promise<Abierta | null> {
  try {
    const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
    return { img: bmp, w: bmp.width, h: bmp.height, cerrar: () => bmp.close() };
  } catch {
    /* sigue con <img> */
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { img, w: img.naturalWidth, h: img.naturalHeight, cerrar: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    return null;
  }
}

type Heic2Any = (o: { blob: Blob; toType: string; quality: number }) => Promise<Blob | Blob[]>;
let heicLib: Promise<Heic2Any | null> | null = null;

/** HEIC fuera de Safari: el conversor se baja solo cuando hace falta. */
function cargarHeic(): Promise<Heic2Any | null> {
  heicLib ??= new Promise((ok) => {
    const w = window as unknown as { heic2any?: Heic2Any };
    if (w.heic2any) return ok(w.heic2any);
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js";
    s.async = true;
    s.onload = () => ok(w.heic2any ?? null);
    s.onerror = () => {
      heicLib = null;
      ok(null);
    };
    document.head.appendChild(s);
  });
  return heicLib;
}

function aJpg(im: Abierta, lado: number, calidad: number): Promise<Blob | null> {
  const k = Math.min(1, lado / Math.max(im.w, im.h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(im.w * k));
  canvas.height = Math.max(1, Math.round(im.h * k));
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  ctx.fillStyle = "#fff"; // lo transparente no queda negro
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(im.img, 0, 0, canvas.width, canvas.height);
  return new Promise((ok) => canvas.toBlob(ok, "image/jpeg", calidad));
}

/**
 * Devuelve un archivo que el servidor acepta. Lanza un Error con un mensaje
 * para enseñar si la foto no se puede leer.
 */
export async function imagenSubible(file: File, opciones: OpcionesImagen = {}): Promise<File> {
  const tipos = (opciones.tipos ?? ["image/jpeg", "image/png"]).map((t) => t.toLowerCase());
  const maxBytes = opciones.maxBytes ?? 5 * 1024 * 1024;
  const lado = opciones.lado ?? 2048;
  if (!esImagen(file)) return file;
  const tipo = file.type.toLowerCase();
  const valeTipo = tipos.includes(tipo);
  // Un JPG/PNG ligero se sube tal cual, sin abrirlo.
  if (valeTipo && file.size <= Math.min(maxBytes, 1024 * 1024)) return file;

  let im = await abrir(file);
  if (!im && (await esHeic(file))) {
    const heic2any = await cargarHeic();
    if (heic2any) {
      try {
        const r = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.9 });
        im = await abrir(Array.isArray(r) ? r[0]! : r);
      } catch {
        /* no se pudo */
      }
    }
  }
  if (!im || !im.w || !im.h) {
    throw new Error("No se puede leer esta foto. Prueba con otra o con una captura de pantalla.");
  }
  try {
    if (valeTipo && file.size <= maxBytes && Math.max(im.w, im.h) <= lado) return file;
    let blob: Blob | null = null;
    // Si aún pesa demasiado, se baja la calidad y luego el tamaño.
    for (const [l, q] of [[lado, 0.88], [lado, 0.75], [lado * 0.7, 0.75], [lado * 0.5, 0.7]] as const) {
      blob = await aJpg(im, l, q);
      if (blob && blob.size <= maxBytes) break;
    }
    if (!blob) throw new Error("No se ha podido preparar la foto.");
    if (blob.size > maxBytes) throw new Error(`La imagen no puede pasar de ${Math.round(maxBytes / 1024 / 1024)} MB`);
    const nombre = (file.name.replace(/\.[^.]*$/, "") || "foto") + ".jpg";
    return new File([blob], nombre, { type: "image/jpeg", lastModified: Date.now() });
  } finally {
    im.cerrar();
  }
}

/** Varias a la vez (para los campos de varias fotos). */
export function imagenesSubibles(files: File[], opciones?: OpcionesImagen): Promise<File[]> {
  return Promise.all(files.map((f) => imagenSubible(f, opciones)));
}
