# Trackteca

Registro personal de videojuegos, pantalla y lectura. Es una web sin servidor propio: el programa vive en un repositorio público y tus datos en otro privado.

## Ponerla en marcha

### 1. Publicar el programa

1. Crea en <https://github.com/new> un repositorio **público** llamado `trackteca`.
2. Dentro, pulsa «uploading an existing file» y arrastra **todo el contenido** de esta carpeta, no la carpeta en sí. Confirma con «Commit changes».
3. Ve a Settings → Pages. En Source elige «Deploy from a branch», rama `main`, carpeta `/ (root)`, y guarda.
4. En un par de minutos la tendrás en `https://TU-USUARIO.github.io/trackteca/`.

Este repositorio no contiene datos ni claves. Nunca subas aquí tu `data.json`.

### 2. Traer lo de MediaLog

Hazlo en el ordenador, desde la dirección publicada: Ajustes → Traer lo de MediaLog → Elegir carpeta → `OneDrive\MediaLogData`. El navegador dirá que va a «subir» los archivos, pero solo los lee esta página. MediaLog no cambia, y si repites la importación no se duplica nada.

### 3. Crear el repositorio de datos

1. Crea otro repositorio, esta vez **privado**, llamado `trackteca-datos`, marcando «Add a README file».
2. Crea un token en <https://github.com/settings/personal-access-tokens/new>: «Only select repositories» → `trackteca-datos`; permiso **Contents: Read and write** y ninguno más.
3. Pégalo en Trackteca → Ajustes → Guardar en GitHub.

La primera subida lleva todas las portadas y tarda un poco. Cada cambio posterior se guarda solo, y el historial del repositorio conserva las versiones anteriores.

### 4. Móvil Android

Abre la misma dirección en Chrome, menú ⋮ → «Añadir a pantalla de inicio» → Instalar. Pega el token en Ajustes y baja todo.

### 5. TMDB, para películas y series

Cuenta gratuita en <https://www.themoviedb.org> y, en Settings → API, solicita una clave de uso personal. Pégala en Ajustes; se sincroniza con tus otros dispositivos. Algunas guías dicen que el formulario pide dirección y teléfono. Si no quieres darlos, Trackteca sigue funcionando con Wikipedia y TVMaze, con datos menos completos.

### 6. Completar las fichas antiguas

Ajustes → Completar datos. Conviene hacerlo después de poner la clave de TMDB.

### 7. Steam (opcional)

Añade precios, horas jugadas y logros. Necesita una cuenta gratuita de Cloudflare.

1. En <https://dash.cloudflare.com>, Workers & Pages → Create → Worker. Ponle `trackteca` y despliégalo.
2. «Edit code», sustituye todo por el contenido de `intermediario/worker.js` y despliega otra vez.
3. En Settings → Variables and Secrets añade como **Secret**: `CLAVE` (una contraseña inventada y larga), `STEAM_KEY` (la de <https://steamcommunity.com/dev/apikey>) y `STEAM_ID` (tu SteamID64).
4. En Trackteca → Ajustes → Catálogos → Steam, escribe la dirección del Worker y la misma `CLAVE`.

## Si algo falla

- **El token no vale:** habrá caducado. Crea otro y conéctalo de nuevo; no se pierde nada.
- **Cambias lo mismo en dos dispositivos sin conexión:** en cada ficha gana el cambio más reciente.
- **Copia aparte:** Ajustes → Descargar copia guarda todo en un archivo, portadas incluidas.

## Para tocar el código

No hay dependencias ni compilación. `node servidor.mjs` la abre en <http://localhost:5600> y `npm test` pasa las pruebas. Para actualizar la versión publicada, sube los archivos cambiados al repositorio.

Datos e imágenes de TMDB, Wikipedia y Wikidata, TVMaze, AniList, Open Library y Steam. Este producto usa la API de TMDB, pero no está avalado ni certificado por TMDB.
