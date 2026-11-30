# Identidad visual de COPI · «Noche · asfalto»

Guía corta para que todas las pantallas nuevas se vean igual. Los valores viven en `src/theme/tokens.ts`; aquí se explica el porqué.

## La idea

COPI se usa dentro de un coche, muchas veces de noche. La interfaz se inspira en la carretera: grafito frío como el asfalto, naranja de señalización como único color de acción y la **marca vial** (un trazo naranja corto) como seña de identidad. El coche sigue siendo el protagonista.

## Reglas

| Tema | Regla |
| --- | --- |
| Color de acción | Solo el naranja (`primary`), y solo en lo que se pulsa o en la acción principal. Los acentos (`accents`) identifican juegos y estadísticas, nunca botones. |
| Texto sobre naranja | Casi negro (`textOnPrimary`, 6,8:1). El blanco sobre naranja no llega al contraste mínimo (2,9:1). |
| Blanco sobre color | `onColor` para avatares, acentos sólidos y fotos. |
| Relieve | Bordes finos (`border`) en tarjetas y grupos. Sombras cortas solo en lo elevado. El resplandor (`Glow`) se reserva para el coche y los momentos de celebración (ranking, Wrapped, tarjeta para compartir). |
| Esquinas | `radius.md` (14) en botones y campos, `radius.lg` (20) en tarjetas y hojas. Pastilla (`pill`) solo en chips, insignias, avatares y botones redondos de icono. |
| Marca vial | `RoadMark` delante de los antetítulos (`ScreenHeader`, `SectionHeader`) y encima de la pestaña activa. No usarla como decoración suelta. |
| Campos | Borde `control` (3:1 con el fondo). Al escribir, borde y etiqueta en naranja; con error, en rojo. |
| Estados vacíos | `EmptyState` con borde discontinuo («plaza libre»), un icono y una frase de qué hacer. |
| Avisos | `Notice`: fondo suave y barra de color a la izquierda. |
| Listas de accesos | Filas dentro de un grupo con separadores (como `QuickAction` en Inicio), no una tarjeta por elemento. |
| Cifras | `stat` y `hero` llevan cifras tabulares para que no bailen al cambiar. |
| Ancho | `Screen` centra el contenido con `layout.maxContent` (680) y margen amplio desde 768 px. La barra inferior se centra igual. |
| Movimiento | Duraciones de `motion` (120/220/340 ms). Todo se desactiva con «reducir movimiento». |
| Web | `useWebStyles` añade el anillo de foco con teclado, el cursor de mano y la transición de color al pasar el ratón. |

## Lo que no hacemos

- Gradientes o resplandores detrás de cualquier tarjeta.
- Emojis como iconos (iconos de `@expo/vector-icons`).
- Colores escritos a mano en los componentes: siempre del tema.
- Un botón dentro de otro (en la web da error): si toda la tarjeta es pulsable, el «botón» de dentro es solo visual.
