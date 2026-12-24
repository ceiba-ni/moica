import type { ReactNode } from 'react';

import { BarraLateral } from '../../../comun/componentes/ui';
import { useDestinosDeBarra } from '../../destinosDeBarra';
import propios from './solicitudes.module.css';

/**
 * Marco con barra lateral compartido por las pantallas del ciclo de solicitudes.
 * En teléfono la barra queda oculta; desde escritorio empuja el contenido.
 */
export default function MarcoDeSolicitudes({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const destinos = useDestinosDeBarra();
  return (
    <div className={propios.paginaAsistente}>
      <div className={propios.barraLateralDeAsistente}>
        <BarraLateral destinos={destinos} />
      </div>
      <main className={propios.principalAsistente}>
        <div className={unirClases(propios.contenidoGestion, className)}>{children}</div>
      </main>
    </div>
  );
}

function unirClases(...partes: Array<string | undefined>): string {
  return partes.filter((parte) => parte !== undefined && parte !== '').join(' ');
}
