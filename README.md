# Juegos para fiestas

Yincana por equipos y juegos para beber, para jugar entre amigos conectados al mismo wifi. Hecha con Angular y un servidor de Node.js sin dependencias. No usa cuentas ni base de datos: todo vive en memoria mientras el servidor está abierto.

## Abrir la fiesta

Necesitas [Node.js](https://nodejs.org) 22.22.3 o superior en un computador conectado al wifi.

- **Windows:** abre `Iniciar.bat`. La primera vez instala y compila, así que necesita internet.
- **Mac o Linux:** `npm install` y luego `npm start`.

Después no hace falta internet. Si Windows pregunta por el firewall, permite el acceso en redes privadas.

Abre la dirección que aparece en la ventana desde un televisor o una tablet y elige **Usar esta pantalla como HOST**. Los demás escanean el código QR.

## Abrir la fiesta con un enlace de Cloudflare

Sirve cuando los celulares no logran entrar por la dirección local. Todos entran por un enlace
`https://….trycloudflare.com`, pero la página solo abre desde el wifi de la casa.

1. Instala [Docker Desktop](https://www.docker.com/products/docker-desktop/) y ábrelo.
2. Abre `Iniciar con Cloudflare.bat`. En Mac o Linux: `docker compose up --build`.
3. En el computador se abre `http://localhost:4321` con el enlace y su código QR. Ábrelo primero
   en el televisor o la tablet que será el HOST.
4. Para terminar, presiona una tecla en la ventana. En Mac o Linux: `docker compose down`.

No necesita cuenta de Cloudflare ni dominio. Ten en cuenta:

- El enlace cambia cada vez que se abre la fiesta.
- Necesita internet durante toda la fiesta. Sin internet, usa `Iniciar.bat`.
- El wifi se reconoce por su dirección pública de internet. Un celular con datos móviles, VPN o
  Relay privado de iCloud queda fuera aunque esté en la casa.
- Algunos proveedores comparten una misma dirección entre varios clientes. Uno de ellos podría
  entrar si tuviera el enlace, así que no lo publiques.
- Los túneles gratuitos son para pruebas y Cloudflare no garantiza que estén siempre disponibles.

## Cómo va una yincana

1. Cada persona entra con un apodo único y su sexo.
2. El HOST toca **Nueva yincana** y elige equipos al azar, a elección o de hombres contra mujeres. Son 2 equipos de 2 a 5 personas.
3. Cada equipo vota por su líder.
4. En el HOST se sacan los juegos que no quieran jugar y se sortean 6. El orden es sorpresa.
5. Aparece la lista de materiales en todos los celulares, para repartirse la búsqueda. Si algo no se consigue, el HOST cambia los juegos que lo usan.
6. Cada líder elige nombre, color, foto y el celular que será el botón. Los juegos parten cuando ambos tocan **Comenzar**.
7. En cada juego, el HOST enseña el tutorial y da la señal. El botón muestra el número de cada participante y en la última pulsación dice **¡VICTORIA!** Gana el primer equipo que llega. Si los equipos son desiguales, ambos presionan tantas veces como el más grande.
8. Si hay empate, se juega un desempate. En la siguiente yincana cada persona conserva o cambia su apodo.

**Compartir en Instagram** aparece en los celulares durante los juegos y al final. Crea una imagen con los equipos, sus colores y fotos, y abre el menú de compartir del celular. Cada persona elige Instagram y publica con su propia cuenta. El menú necesita el enlace de Cloudflare; con `Iniciar.bat` la imagen se descarga.

**Terminar sesión**, en el HOST, borra apodos, fotos y puntajes. Las fotos solo existen en la memoria del servidor y nunca se escriben en el disco.

Un celular sin conexión por más de 2 minutos termina su sesión. Al volver puede recuperar su lugar en la partida en curso.

## Si los celulares no cargan la página

- Revisa que la red de Windows esté marcada como privada.
- Usa la red principal: muchas redes de invitados aíslan los aparatos.
- Apaga los datos móviles si el wifi no tiene internet.

## Desarrollo

| Carpeta | Contenido |
| --- | --- |
| `compartido/` | Los 30 juegos de yincana y los juegos para beber |
| `servidor/` | Reglas de la partida, sus pruebas y el servidor |
| `src/app/` | Pantallas: `entrada`, `host`, `movil` y `beber` |

- `npm test` prueba las reglas de la partida.
- `npm run servidor` y `npm run dev`, en dos ventanas, abren la página en http://localhost:4200 y la recargan con cada cambio.

Para probar sin más personas, `node servidor/simular.js` agrega tres celulares simulados que votan, eligen y presionan solos. Con Docker: `docker compose exec juegos node servidor/simular.js`.

Las fuentes Lilita One, Bowlby One, Figtree y Bangers usan la licencia SIL OFL 1.1.
