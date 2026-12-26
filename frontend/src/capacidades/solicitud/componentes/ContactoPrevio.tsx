import { Boton } from '../../../comun/componentes/ui';
import estilos from '../../../comun/estilos/formulario.module.css';
import { useSesionActual } from '../../auth';
import { pedirContacto, responderContacto } from '../api';
import { useNegociacion } from '../hooks/useSolicitudes';
import propios from '../paginas/solicitudes.module.css';
import { cuentaEstaActiva, nombreDeContraparte } from '../presentacion';
import type { DatosDeSolicitudServicio } from '../tipos';

/**
 * Pedir y autorizar una conversación antes de contratar.
 *
 * Es independiente de la oferta: rechazarla no la toca, y autorizarla ni contrata ni muestra los
 * medios externos. Autorizada, esta sección deja su lugar al chat.
 */
export default function ContactoPrevio({ solicitud }: { solicitud: DatosDeSolicitudServicio }) {
  const { peticionContacto: peticion, idSolicitudServicio: id } = solicitud;
  const sesion = useSesionActual();
  const idUsuario = sesion.data?.usuario.idUsuario;
  const accion = useNegociacion(id);

  if (
    solicitud.estadoActual !== 'PENDIENTE' ||
    peticion?.estado === 'AUTORIZADA' ||
    !cuentaEstaActiva(sesion.data?.usuario.estadoCuenta)
  ) {
    return null;
  }

  const contraparte = nombreDeContraparte(solicitud, idUsuario);
  const porResponder = peticion?.estado === 'PENDIENTE' && peticion.idSolicitante !== idUsuario;

  return (
    <section className={propios.tarjetaContactoPrevio} aria-labelledby="titulo-contacto-previo">
      <h2 className={propios.tituloDeSeccion} id="titulo-contacto-previo">
        Conversar antes de contratar
      </h2>
      <p className={propios.explicacion} role="status">
        {porResponder
          ? `${contraparte} quiere hacerte preguntas por el chat de Moica.`
          : peticion?.estado === 'PENDIENTE'
            ? `Le pediste conversar a ${contraparte}. El chat se abre si lo autoriza.`
            : solicitud.puedePedirContacto
              ? `Si necesitás aclarar algo, pedile a ${contraparte} que abra el chat. No hace falta para ofertar ni para contratar.`
              : `${contraparte} prefirió no conversar todavía. Podés volver a pedirlo cuando te envíe una nueva oferta; cambiar la tuya no lo habilita. Mientras tanto, pueden seguir negociando.`}
      </p>

      {accion.error !== null ? (
        <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
          {accion.error.message}
        </p>
      ) : null}

      {porResponder ? (
        <>
          <div className={propios.acciones}>
            <Boton
              className={propios.botonDeAccion}
              type="button"
              disabled={accion.isPending}
              onClick={() =>
                accion.mutate(() =>
                  responderContacto(id, peticion.idPeticionContacto, 'autorizacion')
                )
              }
            >
              Abrir el chat
            </Boton>
            <Boton
              className={propios.botonDeAccion}
              variante="secundario"
              type="button"
              disabled={accion.isPending}
              onClick={() =>
                accion.mutate(() => responderContacto(id, peticion.idPeticionContacto, 'rechazo'))
              }
            >
              Ahora no
            </Boton>
          </div>
          <p className={propios.avisoDeConfirmacion}>
            Abrirlo no contrata nada ni muestra teléfonos o correos. Decir que no tampoco afecta la
            oferta.
          </p>
        </>
      ) : null}

      {solicitud.puedePedirContacto ? (
        <div className={propios.acciones}>
          <Boton
            className={propios.botonDeAccion}
            variante="secundario"
            type="button"
            disabled={accion.isPending}
            onClick={() => accion.mutate(() => pedirContacto(id))}
          >
            {accion.isPending ? 'Enviando…' : 'Pedir conversar'}
          </Boton>
        </div>
      ) : null}
    </section>
  );
}
