# Universo Val-Ben

La app de la familia Val-Ben. Privada: solo entran los emails dados de alta
en el árbol (email principal u "otro email" de cada ficha) y los admins de
`ADMIN_EMAILS`. Se entra en `/entrar` con Google o con un enlace mágico al
email (NextAuth EmailProvider, enviado por el Gmail SMTP; caduca en 24 h).
Si alguien entra con un email desconocido, va a `/quien-eres`, elige quién
es y al admin le llega un email con un enlace firmado (HMAC con
`NEXTAUTH_SECRET`, 7 días, `lib/acceso.ts`) que guarda ese email en su
ficha. Un email no puede estar en dos fichas, y los emails de alguien que
ya tiene cuenta solo los cambia él o el admin. La primera vez que alguien
del árbol entra, al admin le llega un email (`events.signIn` en
`lib/auth.ts`; una vez por persona, aunque luego entre con su otro email).

- **🌳 Familia**: árbol genealógico (una fila por generación, parejas con ♥
  y líneas a los hijos; los 5 destacados). Solo hay que indicar de cada
  persona sus dos progenitores y su pareja: hermanos, tíos, sobrinos,
  primos, cuñados, suegros... se calculan solos (`lib/familia.ts`). Cada
  ficha tiene datos (nacimiento, teléfono con botón de llamar/WhatsApp),
  su familia, **hitos** (una lista predefinida en `lib/hitos.ts` lista para
  rellenar + los propios que se añadan), **anécdotas y curiosidades**, y las
  fotos del álbum en las que está etiquetado. Los hitos de alguien los
  rellena él mismo y los mismos a quienes podría pedir una
  receta (ancestros, tíos y hermanos); una anécdota o curiosidad la puede
  añadir cualquiera de la familia (borrarla, solo su autor o el admin).
- **🎂 Cumpleaños**: si hoy cumple alguien, sale bien grande en la portada
  (con botón para llamarle); debajo, los próximos 45 días.
- **🍲 Recetas**: cualquiera pide una a una o varias personas, elegidas
  entre todos sus ancestros, sus tíos (y sus parejas) y sus hermanos
  (`Familia.aQuienPuedePedir`) →
  *Pedidas* (email a ellas y al admin). Cualquiera de ellas la empieza →
  *Escribiéndose* (se puede guardar a medias). Al terminarla → *Listas*
  (email a quien la pidió y al admin). Cualquiera puede además escribir
  una receta suya sin que se la pidan. Primero ingredientes, luego pasos
  (con foto opcional en cada paso), consejos y más fotos. Buscador por
  nombre, ingrediente o texto, sin importar tildes.
- **📷 Álbum**: subir varias fotos a la vez con pie, lugar, fecha y
  personas etiquetadas. De la más reciente a la más antigua; filtro por
  año y por persona. Las fotos se reducen en el propio móvil antes de
  subirlas (máx. 2000 px).
- **❓ Ayuda** (`/ayuda`) con instrucciones paso a paso, y un recuadro
  "¿Cómo funciona esto?" en cada sección.
- **✨ Novedades**: historial en `lib/version.ts` (añadir entrada arriba con
  cada cambio visible); pop-up al entrar tras una actualización.

Permisos: casi todo depende del árbol, no de un rol. Las recetas las
escribe a quien se le piden; los hitos de alguien, él mismo, sus
ancestros, tíos y hermanos; las anécdotas, cualquiera; cualquiera sube
fotos. El parentesco del carnet se calcula con el árbol según quién lo
mira. Lo único que se marca a mano es "uno de los 5" (`esNucleo`): salen
destacados y pueden escribir las recetas antiguas pedidas sin
destinatario. La columna `rol` de la base de datos ya no se usa.
Cada uno añade su núcleo desde su ficha (pareja, hijos y sus padres; y
desde la de sus padres/abuelos, los padres de estos) y edita los datos de
su pareja, sus hijos y sus ancestros sin cuenta (`nivelEdicion`,
`puedeAnadirPersona`, `puedeAnadirProgenitorDe` en `lib/permisos.ts`). El
admin (`ADMIN_EMAILS`) además añade a cualquiera, quita personas, cambia
relaciones y tiene el atajo "Añadir hermano/a".

Stack, igual que el resto de apps de Valdun: Next.js 14 (App Router) +
Prisma + Postgres (Neon) + NextAuth (Google) + Vercel (Blob para fotos) +
Tailwind + Vitest + Gmail SMTP para avisos.

---

## 1. Credenciales de Google (login)

1. [console.cloud.google.com](https://console.cloud.google.com) → proyecto
   nuevo "Universo Val-Ben".
2. **APIs y servicios → Pantalla de consentimiento OAuth**: tipo
   **Externo**, nombre de la app, emails de contacto. Si la app sigue "en
   pruebas", con Google solo entran los "Usuarios de prueba"; el resto
   puede entrar igualmente con el enlace por email.
3. **Credenciales → Crear credenciales → ID de cliente de OAuth** →
   **Aplicación web**:
   - Orígenes autorizados: `http://localhost:3000`
   - URI de redirección: `http://localhost:3000/api/auth/callback/google`
   - Cuando tengas la URL de Vercel, añade también
     `https://tu-dominio.vercel.app` y
     `https://tu-dominio.vercel.app/api/auth/callback/google`.
4. Copia el **Client ID** y el **Client Secret** al `.env`.

## 2. Base de datos (Neon)

Ya está creada y con las tablas (`npm run db:push`). La URL con `-pooler`
va en `DATABASE_URL` y la misma sin `-pooler` en `DIRECT_URL`.

Recomendado antes de que la familia empiece a usarla: crear en Neon una
**rama** `dev` para pruebas y dejar la principal para producción (en el
`.env` local, las URLs de producción comentadas, como en los otros
proyectos). Si cambia `prisma/schema.prisma`, hay que hacer `db:push` en las
dos.

## 3. Variables de entorno

Copia `.env.example` como `.env` (ya hecho) y rellena lo que falte:
`GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` (paso 1),
`BLOB_READ_WRITE_TOKEN` (paso 5), `ADMIN_EMAILS` (tu Gmail),
`GMAIL_USER`/`GMAIL_APP_PASSWORD` (avisos; opcional).

## 4. Probar en local

```bash
npm install
npm run dev        # muestra también la IP para abrirla desde el móvil
npm test
```

Entra con tu Gmail de `ADMIN_EMAILS` y, en **Familia → Añadir persona**,
date de alta primero a ti mismo (con tu email de Google) y luego al resto:
papá y mamá (rol Padre/Madre, pareja entre ellos, "uno de los 5"), cada
hijo (rol Hijo, eligiendo sus padres, "uno de los 5"), y luego parejas,
sobrinos, abuelos... Desde la ficha de cualquiera hay atajos para "Añadir
hijo/a" y "Añadir pareja".

**👁️ Ver como…** Fuera de producción, el admin tiene una franja azul arriba
para usar la app como cualquier persona del árbol (papá, un hermano...): ve
exactamente lo que vería esa persona y actúa como ella (pedir una receta
como un hermano, escribirla como mamá, rellenar hitos como padre...), sin
permisos de admin. "Yo (admin)" vuelve a lo normal. En producción
(`VERCEL_ENV=production`) ni aparece ni funciona.

## 5. Desplegar en Vercel

1. Sube el código a un repo de GitHub (ramas `develop` y `main`, como en
   los otros proyectos; `main` = producción).
2. [vercel.com](https://vercel.com) → Add New → Project → el repo.
3. **Storage → Create → Blob** y conéctalo al proyecto (crea solo
   `BLOB_READ_WRITE_TOKEN`). Copia ese token también a tu `.env` local
   para poder subir fotos en local.
4. En Environment Variables añade el resto de variables del `.env`, con
   `NEXTAUTH_URL` = la URL de Vercel.
5. Deploy, y añade la URL de Vercel en Google Cloud (paso 1.3).

## Avisos por email

Con `GMAIL_USER` y `GMAIL_APP_PASSWORD` (contraseña de aplicación de
[myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)):
receta pedida → padres + admin; receta terminada → hijos + admin; alguien
que no está dado de alta intenta entrar → solo admin, con un enlace a
"Añadir a la familia" con su email y nombre ya puestos (como mucho un aviso
cada 6 horas por email). Cada uno
puede desactivarlos o mandarlos a otro email en **Mis datos**. En local
(fuera de Vercel) no se manda ningún email: solo se escribe en la consola
lo que se habría enviado. En las previews de Vercel (`VERCEL_ENV` ≠
`production`) solo les llegan a los admins.

## Icono de la app

`logo1.png` (en la raíz) es el original. Pone "Universo Val-Ben": la
palabra "Universo" se escribió encima de la original, "Familia", con la fuente
Lobster (Google Fonts, licencia OFL), que es casi idéntica a la del logo. El
logo con "Familia" está guardado como `logo1-familia.png`. `scripts/generar-iconos.ps1` saca
de él `app/apple-icon.png` (iPhone), `app/icon.png` (pestaña),
`public/icono-192.png`/`icono-512.png` (Android) y `public/logo.png`
(barra de arriba). Si cambias el logo:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\generar-iconos.ps1
```
