import { useEffect } from 'react';

import { motion } from './tokens';

const STYLE_ID = 'copi-web-styles';

/**
 * Detalles que solo existen en el navegador (versión web para iPhone y ordenador):
 * - Anillo de foco visible al moverse con el teclado (`:focus-visible`), nunca al tocar o hacer clic.
 * - Cursor de mano en todo lo pulsable y transición corta de color al pasar el ratón.
 * - Sin el destello gris al tocar en Safari y con la selección de texto en el color de la marca.
 * - Se respeta «reducir movimiento» del sistema.
 */
export function useWebStyles(focusColor: string, selection: string): void {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }
    style.textContent = `
      html { -webkit-tap-highlight-color: transparent; }
      body { -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; text-rendering: optimizeLegibility; }
      ::selection { background: ${selection}; }
      [role="button"], [role="link"], [role="tab"], [role="radio"], [role="switch"], [role="checkbox"], a, button {
        cursor: pointer;
        transition: background-color ${motion.fast}ms ease-out, border-color ${motion.fast}ms ease-out, opacity ${motion.fast}ms ease-out;
      }
      [aria-disabled="true"] { cursor: not-allowed; }
      [role="button"]:focus-visible, [role="link"]:focus-visible, [role="tab"]:focus-visible, [role="radio"]:focus-visible,
      [role="switch"]:focus-visible, [role="checkbox"]:focus-visible, a:focus-visible, button:focus-visible {
        outline: 2px solid ${focusColor} !important;
        outline-offset: 3px;
      }
      input:focus-visible, textarea:focus-visible { outline: none; }
      @media (prefers-reduced-motion: reduce) {
        *, *::before, *::after { transition-duration: 0ms !important; animation-duration: 0ms !important; }
      }
    `;
  }, [focusColor, selection]);
}
