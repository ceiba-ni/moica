import { useLocation, useNavigate } from 'react-router';

import { Boton } from '../../../comun/componentes/ui';
import formulario from '../../../comun/estilos/formulario.module.css';
import { RUTA_INICIO_SESION, useSesionActual, volverDespuesDeEntrar } from '../../auth';
import { useAcuerdoDeUnCodigo } from '../hooks/useAcuerdoDeUnCodigo';
import estilos from '../paginas/comprobacion.module.css';
import type { CodigoReconocido } from '../tipos';
import AcuerdoParaComparar from './AcuerdoParaComparar';

/**
 * Qué se puede saber de la copia según quién mira.
 *
 * Quien participa en el acuerdo ve lo acordado para compararlo. Cualquier otra persona, con cuenta
 * o sin ella, ve lo que el código no prueba.
 */
export default function ComparacionConLaCopia({ reconocido }: { reconocido: CodigoReconocido }) {
  const sesion = useSesionActual();
  const completa = sesion.data?.sesion.pendienteDeSegundoFactor === false;
  const idUsuario = completa ? sesion.data?.usuario.idUsuario : undefined;
  const acuerdo = useAcuerdoDeUnCodigo(reconocido.codigo, idUsuario);

  if (sesion.isPending || acuerdo.isLoading) {
    return (
      <p className={estilos.suave} role="status">
        Comprobando tu sesión…
      </p>
    );
  }
  if (acuerdo.data) {
    return <AcuerdoParaComparar datos={acuerdo.data} esElUltimo={!reconocido.hayUnoPosterior} />;
  }
  return (
    <>
      <LoQueNoPrueba />
      {acuerdo.isError ? (
        <Fallo mensaje={acuerdo.error.message} reintentar={() => void acuerdo.refetch()} />
      ) : idUsuario === undefined ? (
        <EntrarParaComparar />
      ) : (
        <p className={estilos.suave}>
          Tu cuenta no participa en este acuerdo, así que ves lo mismo que cualquier persona.
        </p>
      )}
    </>
  );
}

function LoQueNoPrueba() {
  return (
    <section className={estilos.recuadro} aria-labelledby="titulo-no-prueba">
      <h2 className={estilos.subtitulo} id="titulo-no-prueba">
        Esto no confirma lo que dice el papel
      </h2>
      <p>
        Por privacidad no mostramos nombres, montos ni detalles. Alguien pudo cambiar un número en
        la copia y dejar el mismo código.
      </p>
      <p>
        Para comprobar los montos, pedile a una de las dos personas que abra este enlace con su
        sesión iniciada.
      </p>
    </section>
  );
}

function EntrarParaComparar() {
  const { pathname } = useLocation();
  const navegar = useNavigate();

  return (
    <Boton
      variante="secundario"
      onClick={() => navegar(RUTA_INICIO_SESION, { state: volverDespuesDeEntrar(pathname) })}
    >
      Soy una de las dos personas: iniciar sesión
    </Boton>
  );
}

function Fallo({ mensaje, reintentar }: { mensaje: string; reintentar: () => void }) {
  return (
    <>
      <p className={`${formulario.aviso} ${formulario.avisoDeError}`} role="alert">
        No pudimos comprobar si participás en este acuerdo. {mensaje}
      </p>
      <Boton variante="secundario" onClick={reintentar}>
        Reintentar
      </Boton>
    </>
  );
}
