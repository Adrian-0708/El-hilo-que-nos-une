# 🎄 El hilo que nos une · I Concurso Jersey Navideño

Web del concurso de fotografía de jerséis navideños organizado por **Victoria FP** (Victoria Institute of Technology), con el dulce apoyo de **La Rondeña**.

Cada participante sube una foto de su jersey por delante y otra por detrás. Después vota el público y un jurado elige al resto de ganadores. Hay cuatro categorías y cada ganador se lleva un lote de polvorones de La Rondeña. El día de la entrega, además, se sortea un quinto lote entre los asistentes que lleven jersey navideño.

> **Estado:** el **frontend** está terminado y adaptado a móvil (plantillas Thymeleaf, estilos y JavaScript de interfaz). El **backend en Spring Boot** está por hacer. Las plantillas ya tienen las rutas y los datos que el backend tendrá que darles (ver [Integración con Spring Boot](#integración-con-spring-boot)).

---

## Índice

- [Cómo funciona el concurso](#cómo-funciona-el-concurso)
- [Páginas](#páginas)
- [Diseño](#diseño)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Probar el diseño sin servidor](#probar-el-diseño-sin-servidor)
- [Integración con Spring Boot](#integración-con-spring-boot)
- [Personalización](#personalización)
- [Pendiente](#pendiente)

---

## Cómo funciona el concurso

Todas las fechas son de diciembre de 2026, en horario peninsular español.

| Fase | Fecha | Qué pasa |
|------|-------|----------|
| **Inscripción** | Del 6 al 10 de diciembre (10:00 h) | Se suben las fotos del jersey. |
| **Votación popular** | Del 10 (10:00 h) al 13 de diciembre (10:00 h) | El público vota: un voto por persona. |
| **Jurado** | Del 13 al 14 de diciembre (10:00 h) | El jurado elige a los otros tres ganadores. |
| **Aviso** | 14 de diciembre, desde las 10:00 h | Se avisa en privado a las cuatro personas seleccionadas. |
| **Entrega** | Miércoles 16 de diciembre, 11:30 h | Entrega de premios, anuncio de las categorías y sorteo presencial en Victoria FP. |

**Categorías:** El más navideño, El más creativo u original y El más extravagante (jurado), y El favorito del público (votación). Primero se decide el favorito del público y después el jurado elige a los otros tres entre las candidaturas restantes: cada participante solo puede ganar una categoría.

**Requisitos para participar:**

- **Solo mayores de 18 años.** Al crear la cuenta hay que marcar «Soy mayor de 18 años». Marcarla equivale a declarar que se tienen y la organización lo da por cierto; si se descubre que un menor la ha marcado, se le retira la participación. Además, la organización puede retirar cualquier foto en la que, a su juicio, aparezca un menor.
- **Seguir las dos cuentas de Victoria FP:** [Instagram @victoriainstitutefp](https://www.instagram.com/victoriainstitutefp/) y [TikTok @victoria_fp_institute](https://www.tiktok.com/@victoria_fp_institute). La organización lo comprueba y, si no se siguen ambas, la candidatura queda descalificada.
- Para **presentar un jersey** o **votar** hay que tener cuenta. El resto de la web se puede ver sin sesión.

**Sorteo presencial:** durante la entrega se sortea un quinto lote de polvorones, igual al de los ganadores. Puede participar gratis cualquier asistente que lleve puesto un jersey navideño; la inscripción se hace en el propio acto con una papeleta numerada, y la persona premiada debe estar presente.

Las bases completas están en `templates/bases.html` y en `static/docs/bases-concurso.pdf`.

---

## Páginas

| Plantilla | Ruta | Descripción |
|-----------|------|-------------|
| `index.html` | `/` | Portada: «¿Tienes el jersey más navideño?», botones Participar y Votar, cuenta atrás, flyer del concurso (al pulsarlo se descarga), cómo funciona, categorías y patrocinio. |
| `participar.html` | `/participar` | Normas, requisitos y formulario de candidatura: foto delantera y trasera, aceptación de las bases y confirmación de la foto. |
| `votar.html` | `/votar` | Galería **anónima** de jerséis (solo se ve el nº de cada jersey) y botón de votar. |
| `premios.html` | `/premios` | El premio, las cuatro categorías, cómo se eligen, la recogida presencial y el sorteo. |
| `fechas.html` | `/fechas` | Cuenta atrás y línea de tiempo con las fases del concurso. |
| `bases.html` | `/bases` | Bases legales completas, con índice y descarga en PDF. |
| `privacidad.html` | `/privacidad` | Aviso de privacidad (pendiente de publicar por la organización). |
| `verificacion.html` | `/verificacion.html?resultado=…` | Adonde redirige el backend tras abrir el enlace del correo (`ok`, `caducado` o `invalido`): «¡Cuenta verificada!» o, si el enlace no vale, un campo para pedir otro correo. |
| `recuperar.html` | `/recuperar` | «¿Has olvidado la contraseña?»: pide el correo y muestra «Revisa tu correo». |
| `restablecer-password.html` | `/restablecer-password.html?token=…` | Enlace del correo de recuperación (1 hora, un solo uso): contraseña nueva y «¡Contraseña cambiada!», o «Este enlace no vale» con el botón para pedir otro. |
| `cuenta.html` | `/cuenta` | Mi cuenta: cambiar la contraseña y borrar la cuenta (con sesión). |
| `admin.html` | `/admin` | Panel de administración: fechas del concurso, jerséis (buscador y retirar con motivo) y ganadores. Sin página de acceso propia: se entra con «Entrar» y la cuenta de admin va directa al panel. La cuenta de admin no participa (ni sube jersey, ni vota, ni se puede borrar). |

Todas las páginas públicas comparten la cabecera con el menú y el botón **Entrar**, la ventana de iniciar sesión / crear cuenta, el menú de usuario, las guirnaldas de los márgenes y el pie con el contacto de Victoria FP, sus redes y el patrocinador. Las dos páginas de administración tienen su propia cabecera.

---

## Diseño

- **Colores:** fondo `#FFF6E5`, verde `#004724` y rojo `#990000` (variables en `:root` de `static/css/styles.css`).
- **Tipografía:** [Lilita One](https://fonts.google.com/specimen/Lilita+One) en títulos y números (la más parecida a la del logo) y [Montserrat](https://fonts.google.com/specimen/Montserrat) en el texto (la del subtítulo del logo). Ambas de Google Fonts.
- **Motivo:** el *hilo*. Tarjetas con borde cosido, un hilo rojo que se dibuja al hacer scroll y guirnaldas de abeto que caen por los márgenes al cargar la página.
- **Adaptada a móvil:**
  - En la portada, el flyer aparece justo antes de los botones Participar y Votar.
  - En la banda del patrocinador, la foto de la caja del premio va encima del logo de La Rondeña.
  - El hilo separador mantiene sus proporciones en pantallas estrechas (sin aplastar el lazo) y engorda el trazo para que se vea igual de grueso.
  - En las bases (hasta 640 px), el calendario pasa a ser una línea de tiempo con un hilo rojo cosido, las fases numeradas y la fecha en una etiqueta; la tabla de categorías se convierte en tarjetas con borde cosido.
- **Sin frameworks:** HTML con Thymeleaf, CSS propio y JavaScript puro, sin dependencias.
- **Accesibilidad:** se respeta `prefers-reduced-motion`, ventanas con `<dialog>`, pestañas y menús con atributos ARIA, y cierre con `Esc`.

---

## Estructura del proyecto

```
El-hilo-que-nos-une/
├── static/
│   ├── css/
│   │   └── styles.css                  # Todos los estilos (incluida la versión móvil)
│   ├── js/
│   │   └── main.js                     # Interacciones de la interfaz
│   ├── docs/
│   │   └── bases-concurso.pdf          # Bases legales en PDF
│   └── img/
│       ├── logo.png                    # Logo del concurso a color (cabecera, ventana de entrar)
│       ├── logo-icono.png              # Solo el icono (cabeceras de página, galería vacía)
│       ├── logo-blanco.png             # Versión blanca, para fondos oscuros (aún sin uso)
│       ├── logo-negro.png              # Versión negra (aún sin uso)
│       ├── favicon.png
│       ├── logo-victoria.png           # Logo de Victoria FP (pie)
│       ├── guirnalda.svg               # Guirnalda de los márgenes
│       ├── flyer.jpg                   # Flyer del concurso (portada, se descarga al pulsarlo)
│       ├── logo-horizontal.png         # Logo anterior (sin uso)
│       ├── logo-vertical.png           # Logo anterior (sin uso)
│       ├── arbol.png                   # Árbol del logo anterior (sin uso)
│       └── patrocinadores/
│           ├── la-rondena.png
│           └── surtido-la-rondena.jpg  # Caja del premio
├── templates/
│   ├── index.html
│   ├── participar.html
│   ├── votar.html
│   ├── premios.html
│   ├── fechas.html
│   ├── bases.html
│   ├── privacidad.html
│   ├── verificacion.html
│   ├── recuperar.html
│   ├── restablecer-password.html
│   ├── cuenta.html
│   └── admin.html
└── README.md
```

Al montar el backend, `static/` y `templates/` van en `src/main/resources/static` y `src/main/resources/templates` del proyecto Spring Boot.

---

## Probar el diseño sin servidor

No hace falta Spring para ver el diseño: basta con **abrir cualquier HTML de `templates/` en el navegador** o usar Live Server.

Sin servidor (`file://` o Live Server en el puerto 5500), `main.js` simula la sesión: cualquier inicio de sesión o registro «entra» y se guarda en `localStorage`, y cerrar sesión la borra.

Para ver la versión móvil, abrir las herramientas de desarrollo del navegador (`F12`) y activar la vista de dispositivo (`Ctrl + Shift + M`).

> Las rutas a CSS, JS e imágenes usan `th:href` y `th:src`, y también llevan `href` y `src` relativos para que funcionen al abrir los archivos sin servidor.

---

## Integración con Spring Boot

Esto es lo que las plantillas esperan del backend.

### Rutas

| Método | Ruta | Uso |
|--------|------|-----|
| `GET` | `/` | Portada |
| `GET` | `/participar` | Normas y formulario de candidatura |
| `POST` | `/participar` | Enviar candidatura (`multipart/form-data`, requiere sesión) |
| `GET` | `/votar` | Galería de jerséis |
| `POST` | `/votar/{id}` | Votar un jersey (requiere sesión) |
| `GET` | `/premios` | Premios |
| `GET` | `/fechas` | Fechas |
| `GET` | `/bases` | Bases legales |
| `GET` | `/privacidad` | Aviso de privacidad |
| `POST` | `/api/auth/login` | Inicio de sesión: devuelve el JWT (lo llama `main.js`) |
| `POST` | `/api/auth/registro` | Alta de usuario (lo llama `main.js`) |
| — | — | Cerrar sesión: `main.js` borra el JWT, no llama al backend |
| `GET` | `/api/auth/verificar?token=…` | Enlace del correo: el backend activa la cuenta y redirige a `/verificacion.html?resultado=…` |
| `POST` | `/api/auth/reenviar-verificacion` | Pedir otro correo de activación (lo llama `main.js`) |
| `POST` | `/api/auth/olvide-password` | Pedir el enlace para cambiar la contraseña (lo llama `main.js`) |
| `POST` | `/api/auth/restablecer-password` | Poner la contraseña nueva con el `token` del enlace del correo (lo llama `main.js`) |
| `GET` | `/admin/login` | Acceso de administración |
| `POST` | `/admin/login` | Inicio de sesión de administración (Spring Security, rol ADMIN) |
| `GET` | `/admin` | Panel de administración (solo rol ADMIN) |
| `POST` | `/admin/ganadores` | Guardar ganadores |
| `POST` | `/admin/jerseys/{id}/eliminar` | Borrar un jersey |

### Campos de los formularios

- **Login:** `username` (correo), `password`, `remember-me`
- **Registro:** `nombre`, `email`, `password`, `password2`, `mayorEdad`, `aceptaBases`. `mayorEdad` es obligatorio: el backend debe rechazar el alta si no llega a `true`
- **Candidatura:** `fotoDelantera`, `fotoTrasera` (JPG, PNG o WebP), `aceptaBases`, `confirmaRequisitos`. Los datos del participante salen de su cuenta.
- **Verificar cuenta:** `token`
- **Recuperar contraseña:** `email`
- **Contraseña nueva:** `token`, `password`, `password2`
- **Acceso admin:** `username`, `password`
- **Ganadores:** `navideno`, `creativo`, `extravagante`, `publico` = id del jersey ganador (si una categoría no se elige, no se envía)

### Datos del modelo

| Atributo | Dónde se usa | Descripción |
|----------|--------------|-------------|
| `usuario` | Todas | Usuario con sesión (`nombre`, `email`), o `null` si no hay sesión |
| `inscripcionAbierta` | Participar | `true` activa el formulario; si falta, queda desactivado |
| `votacionAbierta` | Votar | `true` muestra votos y el botón de votar |
| `jerseys` | Votar | Lista de jerséis: `id`, `imagenDelanteraUrl`, `votos`. **Anónimo:** no enviar a esta vista ningún dato del participante |
| `jerseys` | Admin | Lista de jerséis: `id`, `autor`, `autorId`, `autorEmail`, `imagenDelanteraUrl`, `imagenTraseraUrl`, `votos`, `fechaSubida` |
| `totalVotos`, `ganadores`, `masVotado` | Admin | Total de votos; ganadores actuales (`navideno`, `creativo`, `extravagante`, `publico`: id o `null`); jersey más votado (opcional) |
| `finSubida` / `finSubidaTexto` | Inicio | Cierre de la subida para la cuenta atrás (ISO y texto). Por defecto, 10 de diciembre a las 10:00 |
| `fechaEntregaTexto` | Premios, fechas | Fecha del acto. Si falta: «Fecha pendiente de confirmar» |
| `mensaje` / `error` | Participar, votar, admin, cuenta | Avisos de éxito o error tras un envío |

Los jerséis **no tienen nombre**: se identifican por su nº (`id`). En el panel se distinguen por nº, fecha de subida y fotos, y el buscador filtra por nombre del participante o por nº. Cada participante (`autorId`) solo puede ganar una categoría: el panel lo avisa, pero conviene comprobarlo también en el servidor.

### Detalles de la integración

- `<body data-logged="...">` indica a `main.js` si hay sesión.
- Sin sesión, al tocar una foto del formulario de candidatura, soltar una foto o pulsar «Votar», se abre la ventana de iniciar sesión / crear cuenta (`data-requires-auth="mensaje"`).
- Si el login falla (`?error`), la ventana se abre sola con el aviso (`data-auto-open`).
- El enlace «¿Has olvidado la contraseña?» de la ventana de entrar lleva a `/recuperar`.
- `/admin` debe estar protegido con el rol ADMIN; sin sesión, Spring Security redirige a `/admin/login` (`?error` si falla, `?logout` al salir).
- En el panel, «Borrar» pide confirmación en una ventana antes de enviar, y el buscador (`data-admin-search`) oculta las tarjetas que no coinciden.
- La cuenta atrás de `fechas.html` cambia de fase sola según el calendario (`FASES` en `main.js`) y la línea de tiempo marca los hitos pasados y el siguiente según su `data-date`.

### Continuar con Google

La ventana de entrar / crear cuenta tiene un botón **«Continuar con Google»**, que sirve para entrar y para crear cuenta. Este botón ya habla con la API del backend (`POST /api/auth/google`, ver la sección 2 de la `GUIA.md` del backend):

1. Google le da al navegador un *ID token* y `main.js` se lo manda al backend.
2. Si la cuenta ya existe, el backend devuelve su JWT. `main.js` lo guarda en `sessionStorage` (`token`, `rol` y `usuario`) y pone el nombre en el menú del usuario.
3. Si la cuenta es nueva, el backend responde `REGISTRO_GOOGLE_INCOMPLETO`. Entonces se ve `#panel-google`: la persona **elige su nombre de usuario** (no se usa el de su cuenta de Google) y marca las casillas (mayor de 18, bases y privacidad, consentimiento). Después se vuelve a mandar el mismo token con el nombre y las casillas. Si el nombre no vale (`NOMBRE_NO_VALIDO`: de 2 a 60 caracteres), el aviso aparece en ese mismo paso.
4. «Cerrar sesión» borra el token.

Para activarlo hay que poner el **ID de cliente** de Google Cloud en `GOOGLE_CLIENT_ID`, al principio de la sección «Continuar con Google» de `main.js`. Es público y tiene que ser el mismo que `GOOGLE_CLIENT_ID` del backend. Cómo crearlo: `GUIA.md` del backend. Mientras esté vacío, el botón no se ve. Con Live Server, abrid la web con `http://localhost:5500` (no `127.0.0.1`), que es el origen autorizado en Google. Así `main.js` llama al backend en `http://localhost:8080`.

---

## Personalización

- **Flyer de la portada:** para cambiarlo, sustituir `static/img/flyer.jpg` por la imagen nueva con el mismo nombre. Está pensado para A4 vertical; si tiene otra proporción, cambiar `aspect-ratio` en `.hero__flyer`. Al pulsarlo se descarga como `flyer-el-hilo-que-nos-une.jpg` (atributo `download` en `index.html`).
- **Fechas:** en `FASES` (`main.js`) y en los `data-date` de `fechas.html`.
- **Añadir un patrocinador:** copiar el bloque `<a class="sponsor">` del pie de cada plantilla, con su web, y guardar el logo en `static/img/patrocinadores/`.
- **Colores y estilos:** en `static/css/styles.css`. Los ajustes para móvil están en los bloques `@media (max-width: …)` de cada sección.
- **Inicio de sesión con Google:** `GOOGLE_CLIENT_ID` en `main.js` (ver [Continuar con Google](#continuar-con-google)).

---

## Pendiente

- [ ] Backend en Spring Boot: entidades `Usuario`, `Jersey` y `Voto`, controladores, seguridad y almacenamiento de imágenes
- [ ] Publicar el aviso de privacidad definitivo (`privacidad.html`)
- [ ] Herramienta para que los administradores retiren fotos y candidaturas
- [ ] Controlar que haya un único voto por persona
- [ ] Decidir si el registro pide teléfono (las bases lo exigen para inscribirse)
- [ ] Decidir qué foto se ve en la galería: la candidatura sube dos (`fotoDelantera` y `fotoTrasera`), pero `votar.html` solo muestra una (`imagenDelanteraUrl`)
- [ ] Aclarar cuántas candidaturas puede presentar cada cuenta: la portada dice «Una foto por persona», pero el panel de administración admite hasta 3 jerséis por cuenta

---

## Organiza

**Victoria FP** · Victoria Institute of Technology · [victoriafp.com](https://victoriafp.com) · [Instagram](https://www.instagram.com/victoriainstitutefp/) · [TikTok](https://www.tiktok.com/@victoria_fp_institute)

Con el dulce apoyo de **La Rondeña**
