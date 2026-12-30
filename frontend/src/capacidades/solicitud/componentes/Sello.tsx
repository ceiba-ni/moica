import type { ReactNode } from 'react';

import { IconoCheckCirculo, IconoReloj } from '../../../comun/componentes/ui';
import estilos from './acuerdo.module.css';

const TONOS = {
  vigente: { clase: estilos.selloVigente, Icono: IconoCheckCirculo },
  cerrado: { clase: estilos.selloCerrado, Icono: IconoCheckCirculo },
  porResponder: { clase: estilos.selloPorResponder, Icono: IconoReloj },
  enEspera: { clase: estilos.selloEnEspera, Icono: IconoReloj },
} as const;

/** En qué está un acuerdo o el cambio que se propuso. Lo dice el texto; el icono y el color solo acompañan. */
export default function Sello({
  tono,
  children,
}: {
  tono: keyof typeof TONOS;
  children: ReactNode;
}) {
  const { clase, Icono } = TONOS[tono];
  return (
    <span className={`${estilos.sello} ${clase}`}>
      <Icono />
      {children}
    </span>
  );
}
