/*
 * KaosProfile · editar tu cuenta de Kaoticode, igual en todas las webs.
 *
 * La cuenta es una sola para toda la familia (el pasaporte de Komunly), así
 * que el formulario también: foto, usuario, descripción, teléfono, fecha de
 * nacimiento y si el perfil es público. Antes cada web tenía su copia, con sus
 * campos y sus textos; ahora se cambia aquí y cambia en todas. También el
 * país (lo usan las promociones por país de Komunly).
 *
 * No sabe de routers ni de clientes HTTP: la web le pasa su propio `fetcher`
 * (que ya habla con Komunly con el token puesto) y, si quiere, su componente
 * de enlace. Los estilos van en kaos.css (clases `k-profile*`).
 */
import { useEffect, useRef, useState, type ComponentType, type FormEvent, type ReactNode } from "react";
import { Camera } from "lucide-react";
import { countryOptions } from "./KaosCountries";

/** La cuenta tal y como la devuelve Komunly en `GET /auth/me`. */
export interface KaosAccount {
  id?: string;
  username?: string;
  description?: string | null;
  phone?: string | null;
  birthdate?: string | null;
  /** País ISO alfa-2 («ES»). */
  country?: string | null;
  isPublic?: boolean;
  balance?: number | string;
  profilePicture?: { url?: string } | string | null;
}

export interface KaosProfileProps {
  /**
   * Llama a Komunly con la sesión ya puesta. Se usa con `GET /auth/me` y con
   * `PATCH /users` (el cuerpo es JSON o un FormData con la foto en `images`).
   */
  fetcher: <T>(path: string, init?: RequestInit) => Promise<T>;
  /** Tras guardar: para refrescar el nombre y la foto de la cabecera. */
  onSaved?: (account: KaosAccount) => void;
  /** Un aviso que enseñar («Perfil actualizado», un error…). */
  onMessage?: (kind: "ok" | "err", text: string) => void;
  /** Debajo del nombre: lo propio de cada web (saldo, plan, insignias…). */
  aside?: (account: KaosAccount | null) => ReactNode;
  /** Botón de cancelar: adónde vuelve. Sin él, no sale. */
  cancelHref?: string;
  /** El enlace de la web (next/link, react-router…); por defecto, un `<a>`. */
  link?: ComponentType<{ href: string; className?: string; children: ReactNode }>;
}

/** La foto de la cuenta venga como venga (objeto con `url`, o la url pelada). */
export function kaosAvatarUrl(pic: KaosAccount["profilePicture"]): string {
  if (!pic) return "";
  if (typeof pic === "string") return pic;
  return pic.url ?? "";
}

const MAX_FOTO = 5 * 1024 * 1024;
/** Lado mayor de la foto que se sube (un avatar no necesita más). */
const LADO_FOTO = 1600;

/** Abre una imagen en el navegador (null si no sabe leerla, p. ej. HEIC en algunos móviles). */
async function abrirImagen(file: File): Promise<{ img: CanvasImageSource; w: number; h: number; cerrar: () => void } | null> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { img: bmp, w: bmp.width, h: bmp.height, cerrar: () => bmp.close() };
  } catch {
    /* sigue con <img> */
  }
  const url = URL.createObjectURL(file);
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

/**
 * Komunly solo acepta JPG y PNG, y la galería del móvil da a menudo WEBP
 * (capturas, fotos de WhatsApp), HEIC (cámaras) o fotos enormes. Lo que no
 * sea un JPG/PNG pequeño se pasa aquí a JPG, con el lado mayor a LADO_FOTO.
 */
export async function kaosFotoSubible(file: File): Promise<File | null> {
  const tipo = file.type.toLowerCase();
  if ((tipo === "image/jpeg" || tipo === "image/png") && file.size <= MAX_FOTO) return file;
  const im = await abrirImagen(file);
  if (!im || !im.w || !im.h) return null;
  try {
    const k = Math.min(1, LADO_FOTO / Math.max(im.w, im.h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(im.w * k);
    canvas.height = Math.round(im.h * k);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#fff"; // lo transparente (PNG/WEBP) no queda negro
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(im.img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.88));
    if (!blob) return null;
    const nombre = (file.name.replace(/\.[^.]*$/, "") || "foto") + ".jpg";
    return new File([blob], nombre, { type: "image/jpeg" });
  } finally {
    im.cerrar();
  }
}

function Ancla({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return (
    <a href={href} className={className}>
      {children}
    </a>
  );
}

export default function KaosProfile({ fetcher, onSaved, onMessage, aside, cancelHref, link }: KaosProfileProps) {
  const Link = link ?? Ancla;
  const [account, setAccount] = useState<KaosAccount | null>(null);
  const [form, setForm] = useState({ username: "", description: "", phone: "", birthDate: "", country: "", isPublic: false });
  const [paises] = useState(countryOptions);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fotoBusy, setFotoBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const avisar = (kind: "ok" | "err", text: string) => onMessage?.(kind, text);

  const load = async (): Promise<KaosAccount> => {
    const me = await fetcher<KaosAccount | { user: KaosAccount }>("/auth/me");
    const acc = (me as { user?: KaosAccount }).user ?? (me as KaosAccount);
    setAccount(acc);
    setForm({
      username: acc.username ?? "",
      description: acc.description ?? "",
      phone: acc.phone ?? "",
      birthDate: (acc.birthdate ?? "").slice(0, 10),
      country: acc.country ?? "",
      isPublic: !!acc.isPublic,
    });
    return acc;
  };

  useEffect(() => {
    load()
      .catch((e: Error) => avisar("err", e.message || "No se ha podido cargar tu perfil"))
      .finally(() => setLoading(false));
    // Solo al montar: el fetcher de cada web ya es estable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!account) return;
    setSaving(true);
    try {
      const username = form.username.trim();
      await fetcher("/users", {
        method: "PATCH",
        body: JSON.stringify({
          // El usuario solo se manda si cambió: Komunly lo rechaza si se repite.
          username: username && username !== account.username ? username : undefined,
          description: form.description,
          phone: form.phone,
          birthDate: form.birthDate || undefined,
          country: form.country,
          isPublic: String(form.isPublic),
        }),
      });
      onSaved?.(await load());
      avisar("ok", "Perfil actualizado");
    } catch (err) {
      avisar("err", (err as Error).message || "No se ha podido guardar");
    } finally {
      setSaving(false);
    }
  };

  const cambiarFoto = async (file: File | undefined) => {
    if (!file) return;
    // Algunos móviles no dicen el tipo (vacío): se intenta abrir igual.
    if (file.type && !file.type.startsWith("image/")) return avisar("err", "Elige una imagen");
    setFotoBusy(true);
    try {
      const foto = await kaosFotoSubible(file);
      if (!foto) {
        avisar("err", "No se puede leer esta foto en el navegador. Prueba con otra o con una captura de pantalla.");
        return;
      }
      if (foto.size > MAX_FOTO) {
        avisar("err", "La imagen no puede pasar de 5 MB");
        return;
      }
      const fd = new FormData();
      fd.append("images", foto);
      await fetcher("/users", { method: "PATCH", body: fd });
      onSaved?.(await load());
      avisar("ok", "Foto actualizada");
    } catch (err) {
      avisar("err", (err as Error).message || "No se ha podido subir la foto");
    } finally {
      setFotoBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  if (loading) return <p className="k-profile__loading">Cargando tu perfil…</p>;

  const foto = kaosAvatarUrl(account?.profilePicture);
  const inicial = (account?.username ?? "?").charAt(0).toUpperCase();

  return (
    <form className="k-profile" onSubmit={guardar}>
      <div className="k-profile__top">
        <button type="button" className="k-profile__avatar" onClick={() => fileRef.current?.click()} disabled={fotoBusy} aria-label="Cambiar foto">
          {foto ? <img src={foto} alt="" /> : <span>{inicial}</span>}
          <i aria-hidden="true">{fotoBusy ? "…" : <Camera size={15} />}</i>
        </button>
        <div className="k-profile__who">
          <p className="k-profile__name">{account?.username}</p>
          {aside?.(account)}
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void cambiarFoto(e.target.files?.[0])} />
      </div>

      <label className="k-profile__field">
        <span>Usuario</span>
        <input value={form.username} disabled={saving} maxLength={30} onChange={(e) => setForm({ ...form, username: e.target.value })} />
      </label>
      <label className="k-profile__field">
        <span>Descripción</span>
        <textarea rows={3} value={form.description} disabled={saving} maxLength={300} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </label>
      <div className="k-profile__grid">
        <label className="k-profile__field">
          <span>Teléfono</span>
          <input type="tel" value={form.phone} disabled={saving} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </label>
        <label className="k-profile__field">
          <span>Fecha de nacimiento</span>
          <input type="date" value={form.birthDate} disabled={saving} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} />
        </label>
      </div>
      <label className="k-profile__field">
        <span>País</span>
        <select value={form.country} disabled={saving} onChange={(e) => setForm({ ...form, country: e.target.value })}>
          <option value="">Sin indicar</option>
          {paises.map((p) => (
            <option key={p.code} value={p.code}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <label className="k-profile__check">
        <input type="checkbox" checked={form.isPublic} disabled={saving} onChange={(e) => setForm({ ...form, isPublic: e.target.checked })} />
        <span>¿Quieres que tu perfil sea público?</span>
      </label>

      <div className="k-profile__actions">
        {cancelHref && (
          <Link href={cancelHref} className="k-btn k-btn--ghost">
            Cancelar
          </Link>
        )}
        <button type="submit" className="k-btn" disabled={saving}>
          {saving ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </form>
  );
}
