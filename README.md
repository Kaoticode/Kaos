# Kaos

Componentes y estilos comunes de todas las webs de Kaoticode: menú inferior
(`KaosDock`), barra superior (`KaosTopBar`), pie (`KaosFooter`), patrocinadores,
avisos, contacto, pasaporte, aviso de versión nueva…

**Se cambian aquí una vez y llegan a todas las webs.** Las webs no tienen su
propia copia: en `src/shared/kaos/` solo hay una línea por archivo que reexporta
este paquete (y `brand.ts`, que sí es de cada web).

## Cómo se cambia algo

1. Edita el archivo en `src/` y súbelo a `main` con una PR.
2. Crea una versión: en GitHub → *Releases* → *Draft a new release*, etiqueta
   nueva (`v1.0.1`, `v1.1.0`…) y *Publish*.
3. El workflow **«Actualizar las webs»** abre una PR en cada web con la versión
   nueva y **la deja fusionándose sola**: va a `develop` en las webs que la
   tengan y directa a `main` en las que no. Con auto-merge espera a que los
   checks estén en verde (Vercel incluido), así que si una web rompe, esa PR
   se queda abierta y las demás entran igual.
4. En las webs con `develop`, cuando esa PR ya está dentro el workflow abre y
   fusiona **`develop → main`**, así que la versión llega hasta producción sin
   tocar nada. Cuidado con esto: esa segunda PR sube TODO lo que haya en
   `develop`, no solo Kaos. Si sueles dejar trabajo a medias ahí, quita el
   paso «Subir develop a main».

No hay que preparar nada en cada web: el propio workflow le activa el
auto-merge (**Settings → General → Pull Requests → Allow auto-merge**) antes de
fusionar. Si el token no tiene permiso de administración en esa web, la PR se
fusiona al momento, sin esperar a los checks. Si la rama base exige aprobación,
la PR se queda esperando: el bot no puede aprobar su propia PR.

El workflow necesita el secreto `KAOS_SYNC_TOKEN` (ver más abajo).

## Uso en una web

```jsonc
// package.json
"@kaoticode/kaos": "github:Kaoticode/kaos#v1.0.0"
```

```ts
// next.config.ts: el paquete se publica en TypeScript
transpilePackages: ["@kaoticode/kaos"],
```

```ts
import KaosFooter from "@kaoticode/kaos/KaosFooter";
import { KAOS_APPS } from "@kaoticode/kaos/KaosApps";
```

```css
@import "@kaoticode/kaos/kaos.css";
```

Los iconos de las apps siguen en `public/kaos/apps/` de cada web.

## Secreto `KAOS_SYNC_TOKEN`

Token de GitHub con acceso a los repos de las webs y permisos **Contents: Read
and write** y **Pull requests: Read and write** (hace falta escribir y fusionar).
Ojo: un token *fine-grained* solo vale para UN propietario y la lista mezcla
`Kaoticode` con `KOMPETENCIA`, así que o es un token clásico con ámbito `repo`
o hacen falta dos y repartirlos en el workflow. Se guarda en
este repo: *Settings → Secrets and variables → Actions → New repository secret*.

Componentes: `KaosDock`, `KaosTopBar`, `KaosFooter`, `KaosSponsors`, `KaosFeedback`,
`KaosContact`, `KaosPassport`, `KaosUpdate`, `KaosScrollTop`, `KaosMarquee` y
`KaosShare` (botón de compartir: hoja nativa del móvil o panel con WhatsApp,
Telegram, X, Facebook, correo y copiar enlace).

El pasaporte (`KaosPassport`) pide también el **país** al crear la cuenta
(`KaosSignUpData.country`, ISO alfa-2): sale solo del prefijo del teléfono o del
idioma del navegador y se puede cambiar. Cada web lo manda a su registro tal
cual; Komunly lo usa para las promociones por país. `KaosProfile` deja
cambiarlo, y la lista de países está en `KaosCountries`.

Las normas de diseño están en [DESIGN.md](DESIGN.md).

## KaosSeason · temáticas de temporada

Una línea en el layout raíz y cada web se viste sola según la fecha (hora de España):

| Temporada | Fechas | Qué se ve |
|---|---|---|
| Halloween | 15 oct – 1 nov | Murciélagos ~9 s al entrar |
| Navidad | 1 dic – 6 ene | Copos de nieve dibujados ~9 s al entrar |
| Nochevieja | 31 dic – 1 ene | Fuegos ~9 s al entrar y confeti |
| San Valentín | 1 – 14 feb | Corazones cayendo |
| Carnaval | sábado – martes de Carnaval (según la Pascua) | Confeti |
| Black Friday | lunes – Cyber Monday | Luz ambiente y bordes negro y amarillo (solo si la web lo pide) |

Sin guirnaldas en ninguna temporada. Lo fijo: luz ambiente del color de la temporada y borde en las tarjetas con `k-season-glow`. Los murciélagos, los copos y los fuegos salen ~9 s una vez por visita; en carrito, pago, cuenta y admin (`KAOS_SEASON_QUIET`, o la prop `quiet`) no se mueve nada. Ponen `--k-season-1` / `--k-season-2` en `<html>`. Las tarjetas con la clase `k-season-glow` cogen el borde de temporada.

```tsx
import KaosSeason from "@kaoticode/kaos/KaosSeason";

<KaosSeason />                                     // webs normales
<KaosSeason seasons={[...todas, "blackfriday"]} /> // tiendas
<KaosSeason season="off" />                        // apagar
```

Para probarlo fuera de fecha: `?kaos-season=halloween` (o `navidad`, `nochevieja`, `sanvalentin`, `carnaval`, `blackfriday`, `off`). Sin animación con «reducir movimiento» y oculto al imprimir.

## KaosName · el nombre brilla según el plan

Bronce en marrón, plata en plateado y oro en dorado, igual que en Komunly. El nivel se pide a la API pública de Komunly (`/public/plan-tiers`), agrupando todos los nombres de la pantalla en una sola consulta y guardándolo 5 minutos. Si la web ya sabe el nivel, se le pasa con `tier`.

```tsx
import KaosName from "@kaoticode/kaos/KaosName";

<KaosName name={author.username} userId={author.id} />   // por id de Komunly (lo mejor)
<KaosName name={user.username} />                       // por nombre de usuario
<KaosName name={user.username} tier="gold" />            // nivel ya conocido
```

`configureKaosNames({ apiUrl })` cambia la API (por defecto, la de producción). Sin animación con «reducir movimiento».
