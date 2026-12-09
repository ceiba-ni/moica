import { useEffect } from 'react';

import { PieDePagina } from '../../comun/componentes/ui';
import { EncabezadoDeInicio } from '../EncabezadoDeInicio';
import { CintaDeOficios } from './CintaDeOficios';
import { SeccionCompromisos } from './SeccionCompromisos';
import { SeccionEquipo } from './SeccionEquipo';
import { SeccionInvitacion } from './SeccionInvitacion';
import { SeccionNombre } from './SeccionNombre';
import { SeccionOrigen } from './SeccionOrigen';
import { SeccionPresentacion } from './SeccionPresentacion';
import { SeccionValores } from './SeccionValores';
import base from './SobreMoica.module.css';

/**
 * Página institucional «Sobre Moica».
 *
 * Cuenta de dónde viene el nombre, qué problema resuelve y cómo se cuida la
 * confianza. Los textos salen de la identidad de marca y del documento base
 * del proyecto; los compromisos solo describen lo que el MVP ya hace.
 *
 * Las animaciones son una mejora progresiva: sin soporte o con
 * `prefers-reduced-motion`, todo el contenido se ve en su estado final.
 */
export default function SobreMoica() {
  // Se llega aquí desde el pie de página: sin esto la página abriría por el final.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className={base.pagina}>
      <EncabezadoDeInicio />
      <main className={base.principal}>
        <SeccionPresentacion />
        <CintaDeOficios />
        <SeccionOrigen />
        <SeccionNombre />
        <SeccionCompromisos />
        <SeccionValores />
        <SeccionEquipo />
        <SeccionInvitacion />
      </main>
      <PieDePagina />
    </div>
  );
}
