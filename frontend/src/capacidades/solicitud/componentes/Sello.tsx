import type { ReactNode } from 'react';

import { IconoCheckCirculo } from '../../../comun/componentes/ui';
import estilos from './acuerdo.module.css';

const TONOS = {
  vigente: { clase: estilos.selloVigente, Icono: IconoCheckCirculo },
  cerrado: { clase: estilos.selloCerrado, Icono: IconoCheckCirculo },
} as const;

/** En qué está un acuerdo. Lo dice el texto; el icono y el color solo acompañan. */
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
