# Kaos

Componentes y estilos comunes de todas las webs de Kaoticode: menú inferior
(`KaosDock`), barra superior (`KaosTopBar`), pie (`KaosFooter`), patrocinadores,
avisos, contacto, pasaporte, aviso de versión nueva…

**Las webs ya no dependen de este paquete.** Cada web lleva su propia copia de
los componentes y del CSS en `src/shared/kaos/` (en `kaoticode-web`,
`src/lib/kaos/`), así que se instala y se construye sin acceso a este repo. Este
repo queda como **referencia y fuente de la que copiar**: cuando se cambie algo
aquí y se quiera en una web, se copia el archivo a su carpeta.

Ya no existe el workflow que abría PRs en cada web al publicar una versión
(`sync.yml`), ni hace falta el secreto `KAOS_SYNC_TOKEN`. `KOMPETENCIA/web` sigue
usando el paquete fijado a su versión, hasta que se migre también.

## Uso en una web (histórico)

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
