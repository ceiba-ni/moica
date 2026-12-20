import type { ReactNode } from 'react';

import { BarraLateral } from '../../../comun/componentes/ui';
import { DESTINOS_DE_BARRA } from '../../destinosDeBarra';
import propios from './servicios.module.css';

/**
 * Marco con barra lateral del panel, compartido por el listado y la edición
 * de servicios propios. En teléfono la barra queda oculta; desde tableta
 * empuja el contenido como en `NuevoServicio` y `PanelUsuario`.
 */
export default function MarcoDeGestionDeServicios({
  children,
  itemActivo = 'inicio',
}: {
  children: ReactNode;
  itemActivo?: 'inicio' | 'perfil';
}) {
  return (
    <div className={propios.paginaAsistente}>
      <div className={propios.barraLateralDeAsistente}>
        <BarraLateral itemActivo={itemActivo} destinos={DESTINOS_DE_BARRA} />
      </div>
      <main className={propios.principalAsistente}>
        <div className={propios.contenidoGestion}>{children}</div>
      </main>
    </div>
  );
}
