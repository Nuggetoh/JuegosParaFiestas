# Juegos para fiestas

Yincana por equipos y juegos para beber, para jugar entre amigos conectados al mismo wifi. Hecha con Angular y un servidor de Node.js sin dependencias. No usa cuentas ni base de datos: todo vive en memoria mientras el servidor está abierto.

## Abrir la fiesta

Necesitas [Node.js](https://nodejs.org) 22.22.3 o superior en un computador conectado al wifi.

- **Windows:** abre `Iniciar.bat`. La primera vez instala y compila, así que necesita internet.
- **Mac o Linux:** `npm install` y luego `npm start`.

Después no hace falta internet. Si Windows pregunta por el firewall, permite el acceso en redes privadas.

Abre la dirección que aparece en la ventana desde un televisor o una tablet y elige **Usar esta pantalla como HOST**. Los demás escanean el código QR.

## Cómo va una yincana

1. Cada persona entra con un apodo único y su sexo.
2. El HOST toca **Nueva yincana** y elige equipos al azar, a elección o de hombres contra mujeres. Son 2 equipos de 2 a 5 personas.
3. Cada equipo vota por su líder, que escribe el nombre del equipo y elige qué celular será su botón.
4. El HOST muestra 6 juegos al azar de los 30 y los materiales que hay que juntar.
5. En cada juego, el HOST enseña el tutorial y da la señal. El primer equipo que cumple y presiona su botón gana el punto. Los demás celulares muestran el marcador.
6. Si hay empate, se juega un desempate. En la siguiente yincana cada persona conserva o cambia su apodo.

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

Las fuentes Lilita One y Figtree usan la licencia SIL OFL 1.1.
