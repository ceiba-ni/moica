import type { ReactNode } from 'react';

import { BarraLateral } from '../../../comun/componentes/ui';
import { useDestinosDeBarra } from '../../destinosDeBarra';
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
  const destinos = useDestinosDeBarra();
  return (
    <div className={propios.paginaAsistente}>
      <div className={propios.barraLateralDeAsistente}>
        <BarraLateral itemActivo={itemActivo} destinos={destinos} />
      </div>
      <main className={propios.principalAsistente}>
        <div className={propios.contenidoGestion}>{children}</div>
      </main>
    </div>
  );
}
