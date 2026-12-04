# Ceniza · Alta Cocina de Origen

Este es el proyecto de IHM: la web de reservas del restaurante **Ceniza**, programada a partir de nuestro prototipo en Figma.

Está hecha con React, Vite y Tailwind, pero no necesitas saber nada de eso para verla. Solo sigue estos pasos 👇

---

## Antes de empezar (solo la primera vez)

Necesitas tener instaladas dos cosas en tu computadora:

- **Node.js**, versión 22 o más nueva → descárgalo de [nodejs.org](https://nodejs.org) (elige la versión que dice **LTS**).
- **Git** → descárgalo de [git-scm.com](https://git-scm.com).

¿No sabes si ya los tienes? Abre una terminal y escribe `node -v` y `git -v`. Si te sale un número de versión, ya está.

## Descargar el proyecto (solo la primera vez)

Abre una terminal en la carpeta donde quieras guardarlo y copia esto:

```bash
git clone https://github.com/roymix7u7/ihm-proyecto.git
cd ihm-proyecto
npm install
```

El último comando descarga todo lo que el proyecto necesita. Tarda uno o dos minutos, ten paciencia ☕

> 📦 **¿Sin Git?** También puedes entrar a [github.com/roymix7u7/ihm-proyecto](https://github.com/roymix7u7/ihm-proyecto), pulsar el botón verde **Code → Download ZIP**, descomprimirlo, abrir una terminal dentro de esa carpeta y correr `npm install`. Eso sí: así no podrás subir cambios ni traer los de los demás.

## Ver la página

Cada vez que quieras abrirla:

```bash
npm run dev
```

Luego entra a **http://localhost:5173** en tu navegador y listo 🎉

Mientras la terminal siga abierta, cualquier cambio que hagas en el código se verá al instante en la página. Para apagarla, presiona `Ctrl + C` en la terminal.

> 💡 Para ver cómo se ve en celular: presiona `F12` en el navegador y luego `Ctrl + Shift + M`.

## Probar la página (datos de demostración)

Todo funciona sin base de datos: lo que hagas se guarda en tu navegador.

- **Cuenta para entrar:** `carlos.menalv@gmail.com` · contraseña `Ceniza2026` (o crea la tuya en "Crear cuenta").
- **Pago aprobado:** usa la tarjeta `4111 1111 1111 1111`, cualquier fecha futura y cualquier CVV.
- **Pago rechazado:** usa la tarjeta `4000 0000 0000 0002`, o el código `000000` en Yape/Plin.
- **Comprobante en PDF:** después de pagar, o desde *Mi Reserva*, pulsa "Descargar comprobante".
- **Registro:** puedes elegir DNI (8 dígitos), Carnet de extranjería (9 dígitos) o Pasaporte (6 a 12 letras o números).
- **Accesibilidad:** el ícono de la persona en la barra de arriba abre el panel para agrandar o achicar la página (de 90 % a 200 %), igual que el zoom del navegador.
- **Verificación de correo:** al crear una cuenta te llega un código de 6 dígitos al correo y tienes que escribirlo para activarla. En tu computadora (`npm run dev`), si no configuraste el correo, el código aparece en la terminal donde corre la página.
- **Empezar de cero:** abre las herramientas del navegador (`F12`) → pestaña *Application* → *Local storage* → borra todo y recarga.

## Correos de verificación (opcional en local)

Los correos se envían desde una cuenta de Gmail. Para que lleguen de verdad también en tu computadora, crea un archivo `.env.local` en la raíz del proyecto (no se sube a GitHub):

```bash
SMTP_USER=cuenta@gmail.com
SMTP_PASS=abcd efgh ijkl mnop   # contraseña de aplicación de Google, no la contraseña normal
```

La contraseña de aplicación se crea en [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords) (la cuenta necesita la verificación en dos pasos activada). En Vercel estas mismas variables, más `VERIFICACION_SECRETO`, están en *Settings → Environment Variables*.

## Antes de ponerte a trabajar

Trae siempre lo último que subieron los demás, así evitamos pisarnos el trabajo:

```bash
git pull
npm install
```

## Subir tus cambios

Cuando termines algo:

```bash
git add .
git commit -m "Qué hiciste, en pocas palabras"
git push
```

Para poder subir cambios, Roy tiene que agregarte primero como colaborador del repositorio. Pídeselo si aún no lo hizo.

> 🤝 Para no chocar entre nosotros, avisemos en el grupo qué pantalla está haciendo cada uno.

---

## ¿Dónde está cada cosa?

El código está ordenado por lo que hace el usuario, no por tipo de archivo:

```
src/
├── main.jsx          Arranque de la app
├── App.jsx           Todas las rutas (qué pantalla va en cada URL)
├── index.css         Colores y tipografías del Figma
│
├── modulos/          Una carpeta por cada flujo del usuario
│   ├── informacion/    Inicio, Ambientes, Detalle de ambiente y Menú
│   ├── cuenta/         Login, Registro, Perfil y la sesión del usuario
│   ├── reserva/        El proceso de reserva en 7 pasos
│   │   ├── pasos/        Una pantalla por paso (Personas → … → Confirmación)
│   │   └── componentes/  Calendario, horarios, stepper, temporizador…
│   └── mi-reserva/     Ver, reprogramar y cancelar una reserva
│
├── datos/            El "backend" simulado (se guarda en el navegador)
│   ├── usuarios.js · disponibilidad.js · pagos.js · reservas.js
│   └── catalogos/      Ambientes, platos, horarios y precios
│
├── compartido/       Piezas que usan varias pantallas
│   ├── layout/         Navbar, Footer y página 404
│   ├── ui/             Botones, modales, breadcrumb…
│   ├── formularios/    Campos, desplegables y reglas de validación
│   └── accesibilidad/  Panel para cambiar el tamaño de la página
│
└── assets/           Imágenes e íconos exportados de Figma
```

---

## Reglas para programar

Para que todo se vea igual y el panel de accesibilidad siga funcionando:

- **Colores y letras:** usa los del Figma que están en `src/index.css` (`bg-crema`, `text-carbon`, `text-oro`, `font-serif`…), no códigos de color sueltos.
- **Tamaños de texto:** usa `text-xs`, `text-sm`, `text-base`, `text-lg`… El texto normal (`text-base`) mide 22 px porque la página la visitarán personas mayores. No uses tamaños en px como `text-[13px]`.
- **Responsive:** usa `sm:`, `md:`, `lg:` y `xl:` como siempre. No uses `min-[800px]:` ni `max-[800px]:`, porque esos no responden al zoom del panel de accesibilidad.
- **Antes de subir**, revisa que no haya errores con `npm run lint` y que la página se vea bien en celular (390 px de ancho, sin scroll hacia los lados).

---

## ¿Algo no funciona?

- **"npm no se reconoce como comando"** → Falta instalar Node.js, o necesitas cerrar y volver a abrir la terminal después de instalarlo.
- **Sale un error que menciona la versión de Node** → Tienes una versión antigua. Instala la última LTS desde [nodejs.org](https://nodejs.org).
- **La página sale en blanco o con errores raros después de un `git pull`** → Corre `npm install` otra vez.
- **Nada de lo anterior** → Escribe en el grupo y lo vemos juntos 🙌
