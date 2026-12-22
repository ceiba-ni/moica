import { Link } from 'react-router';

import { Boton, IconoGuardar } from '../../../comun/componentes/ui';
import { rutaDeInicioSesion, useSesionActual } from '../../auth';
import { esCuentaCambiada, useCambioDeGuardado, useGuardados } from '../hooks/useGuardados';
import { RUTA_GUARDADOS } from '../rutas';
import type { TipoDeGuardado } from '../tipos';
import estilos from './botonDeGuardar.module.css';

/** Guarda o quita un servicio o un prestador en la cuenta de la sesión. */
export default function BotonDeGuardar({ tipo, id }: { tipo: TipoDeGuardado; id: number }) {
  const sesion = useSesionActual();

  if (sesion.data === null) {
    return (
      <div className={estilos.guardar}>
        <Link className={estilos.acceso} to={rutaDeInicioSesion()}>
          <IconoGuardar />
          Iniciá sesión para guardar
        </Link>
      </div>
    );
  }

  if (sesion.data?.sesion.pendienteDeSegundoFactor) {
    return (
      <p className={estilos.nota} role="status">
        Terminá de verificar tu segundo factor para guardar.
      </p>
    );
  }

  if (sesion.data === undefined) {
    return sesion.isError ? (
      <FalloAlConsultar
        mensaje="No pudimos comprobar tu sesión."
        reintentar={() => void sesion.refetch()}
      />
    ) : (
      <p className={estilos.nota} role="status">
        Comprobando tu sesión…
      </p>
    );
  }

  // La clave reinicia el estado de la acción al cambiar de cuenta o de elemento.
  const idUsuario = sesion.data.usuario.idUsuario;
  return (
    <Alternador
      key={`${idUsuario}-${tipo}-${id}`}
      verificando={sesion.isFetching}
      {...{ idUsuario, tipo, id }}
    />
  );
}

function Alternador({
  idUsuario,
  tipo,
  id,
  verificando,
}: {
  idUsuario: number;
  tipo: TipoDeGuardado;
  id: number;
  /** La sesión se está revalidando: podría haber cambiado de cuenta. */
  verificando: boolean;
}) {
  const lista = useGuardados(idUsuario);
  const cambio = useCambioDeGuardado(idUsuario, tipo, id);

  if (lista.isPending) {
    return (
      <p className={estilos.nota} role="status">
        Comprobando tus guardados…
      </p>
    );
  }

  // Con la lista ya leída, un fallo al releerla no puede tapar el botón ni el error de la acción.
  if (lista.data === undefined || esCuentaCambiada(lista.error)) {
    return (
      <FalloAlConsultar
        mensaje="No pudimos consultar tus guardados."
        reintentar={() => void lista.refetch()}
      />
    );
  }

  const guardado =
    tipo === 'servicio'
      ? lista.data.servicios.some((item) => item.idServicioPublicado === id)
      : lista.data.prestadores.some((item) => item.idPrestador === id);

  return (
    <div className={estilos.guardar}>
      <Boton
        variante="contorno"
        disabled={cambio.isPending || verificando}
        onClick={() => cambio.mutate(guardado ? 'quitar' : 'guardar')}
      >
        <IconoGuardar />
        {cambio.isPending
          ? cambio.variables === 'guardar'
            ? 'Guardando…'
            : 'Quitando…'
          : guardado
            ? 'Quitar de guardados'
            : `Guardar ${tipo}`}
      </Boton>
      {cambio.error !== null && (
        <p className={estilos.error} role="alert">
          {cambio.error.message}
        </p>
      )}
      {lista.error !== null && (
        <FalloAlConsultar
          mensaje={`No pudimos actualizar tus guardados. ${lista.error.message}`}
          reintentar={() => void lista.refetch()}
        />
      )}
      <p className={estilos.nota} role="status">
        {guardado ? 'Guardado en tu cuenta. ' : ''}
        <Link to={RUTA_GUARDADOS}>Ver Guardados</Link>
      </p>
    </div>
  );
}

function FalloAlConsultar({ mensaje, reintentar }: { mensaje: string; reintentar: () => void }) {
  return (
    <div className={estilos.guardar}>
      <p className={estilos.error} role="alert">
        {mensaje}
      </p>
      <Boton variante="contorno" onClick={reintentar}>
        Reintentar
      </Boton>
    </div>
  );
}
