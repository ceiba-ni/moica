import type { AnchorHTMLAttributes, KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { useHref, useLinkClickHandler } from 'react-router';

import estilos from './EnlaceDiferible.module.css';

export type AccesoDiferible = {
  destino: string;
  /** Se está revalidando: todavía no se puede afirmar que `destino` corresponda. */
  pendiente: boolean;
  /** Devuelve `true` si se quedó con el gesto para resolverlo al confirmar. */
  alActivar: () => boolean;
};

type Propiedades = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'role'> & AccesoDiferible;

function conModificador(evento: MouseEvent | KeyboardEvent) {
  return evento.ctrlKey || evento.shiftKey || evento.metaKey || evento.altKey;
}

/**
 * Enlace que no desaparece mientras se revalida: es el mismo nodo, así que un clic que empezó sobre
 * él no se pierde. Pendiente no tiene `href` y se comporta como un botón que recuerda la intención.
 */
export function EnlaceDiferible({ destino, pendiente, alActivar, onClick, ...resto }: Propiedades) {
  const href = useHref(destino);
  const navegarAlDestino = useLinkClickHandler(destino);

  return (
    <a
      {...resto}
      href={pendiente ? undefined : href}
      role={pendiente ? 'button' : undefined}
      tabIndex={pendiente ? 0 : undefined}
      onClick={(evento) => {
        // Con modificador u otro botón no es «ir aquí»: se deja al navegador y no se recuerda.
        if (evento.button === 0 && !conModificador(evento) && alActivar()) {
          evento.preventDefault();
          return;
        }
        onClick?.(evento);
        navegarAlDestino(evento);
      }}
      onKeyDown={(evento) => {
        const activa = evento.key === 'Enter' || evento.key === ' ';
        if (pendiente && activa && !conModificador(evento)) {
          evento.preventDefault();
          alActivar();
        }
      }}
    />
  );
}

/**
 * Muestra `enEspera` sobre el texto anterior, que sigue ocupando su sitio sin verse ni leerse: así
 * nada se mueve bajo el puntero.
 */
export function TextoEnEspera({
  pendiente,
  enEspera,
  children,
}: {
  pendiente: boolean;
  enEspera: ReactNode;
  children: ReactNode;
}) {
  return (
    <span className={estilos.espera}>
      <span className={pendiente ? estilos.oculto : undefined} aria-hidden={pendiente || undefined}>
        {children}
      </span>
      {pendiente && <span className={estilos.encima}>{enEspera}</span>}
    </span>
  );
}
