import type { ReactNode } from 'react';

import { IconoChevronDerecha } from '../../../comun/componentes/ui';
import estilos from './acuerdo.module.css';

export default function Plegable({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <details className={estilos.plegable}>
      <summary>
        <IconoChevronDerecha />
        {titulo}
      </summary>
      <div className={estilos.cuerpoPlegable}>{children}</div>
    </details>
  );
}
