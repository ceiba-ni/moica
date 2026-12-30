import { useRef, useState } from 'react';

import { Boton } from '../../../comun/componentes/ui';
import estilos from '../../../comun/estilos/formulario.module.css';
import { useSesionActual } from '../../auth';
import { aceptarOferta, enviarOferta, rechazarOferta } from '../api';
import { useDecision, useFocoDelResultado, type Envio } from '../hooks/useDecision';
import { useNegociacion } from '../hooks/useSolicitudes';
import propios from '../paginas/solicitudes.module.css';
import {
  cambioDelPublicado,
  cuentaEstaActiva,
  horarioVisible,
  nombreDeContraparte,
  precioDeCondiciones,
  seContrato,
} from '../presentacion';
import type { DatosDeSolicitudServicio, Oferta } from '../tipos';
import AcuerdoDeSolicitud from './AcuerdoDeSolicitud';
import CondicionesDeOferta from './CondicionesDeOferta';
import Confirmacion from './Confirmacion';
import FormularioDeOferta from './FormularioDeOferta';
import PreciosDelCaso from './PreciosDelCaso';

/**
 * La oferta mientras se negocia y el acuerdo una vez contratado.
 *
 * Aceptar es lo único que contrata, y solo contrata la revisión que la persona tenía delante: si
 * llega otra mientras decide, la confirmación se descarta y hay que mirar las condiciones nuevas.
 */
export default function NegociacionDeSolicitud({
  solicitud,
}: {
  solicitud: DatosDeSolicitudServicio;
}) {
  const contratada = seContrato(solicitud);
  const titulo = useRef<HTMLHeadingElement>(null);
  const [contratadaAqui, setContratadaAqui] = useState<{ id: number; envio: Envio } | null>(null);
  // El botón que contrató desaparece con la oferta: sin esto el foco vuelve al principio de la
  // página. Solo tras contratar desde aquí; abrir un acuerdo o que contrate la otra persona no.
  const recienContratada = contratada && contratadaAqui?.id === solicitud.idSolicitudServicio;
  useFocoDelResultado(titulo, recienContratada ? contratadaAqui.envio : null);

  if (!contratada && solicitud.estadoActual !== 'PENDIENTE' && solicitud.oferta === null) {
    return null;
  }
  return contratada ? (
    <AcuerdoDeSolicitud solicitud={solicitud} titulo={titulo} />
  ) : (
    <SinContratar
      // Lo que se estaba decidiendo en una solicitud no pasa a otra.
      key={solicitud.idSolicitudServicio}
      solicitud={solicitud}
      alContratar={(envio) => setContratadaAqui({ id: solicitud.idSolicitudServicio, envio })}
    />
  );
}

function SinContratar({
  solicitud,
  alContratar,
}: {
  solicitud: DatosDeSolicitudServicio;
  /** Con el envío que contrató: el acuerdo decide si le corresponde el foco. */
  alContratar: (envio: Envio) => void;
}) {
  const { oferta, idSolicitudServicio: id } = solicitud;
  const sesion = useSesionActual();
  const idUsuario = sesion.data?.usuario.idUsuario;
  const cuentaActiva = cuentaEstaActiva(sesion.data?.usuario.estadoCuenta);
  const negociacion = useNegociacion(id);
  const seccion = useRef<HTMLElement>(null);
  const [logrado, setLogrado] = useState<Envio | null>(null);
  useFocoDelResultado(seccion, logrado);

  const abierta = solicitud.estadoActual === 'PENDIENTE';
  const revision = oferta?.revision ?? 0;
  const { paso, cambioAlDecidir, aviso, ...decision } = useDecision<
    'aceptar' | 'rechazar' | 'ofertar'
  >({ version: revision, abierta, deEscribir: 'ofertar' });
  const contraparte = nombreDeContraparte(solicitud, idUsuario);
  const esPropia = oferta !== null && oferta.idAutor === idUsuario;
  const puedeResponder = oferta !== null && oferta.estado === 'VIGENTE' && !esPropia;
  const puedeOfertar = oferta !== null || idUsuario === solicitud.idPrestador;

  const cambioDePrecio = cambioDelPublicado(solicitud);

  function abrir(tipo: 'aceptar' | 'rechazar' | 'ofertar') {
    negociacion.reset();
    decision.abrir(tipo);
  }

  function cerrar() {
    negociacion.reset();
    decision.cerrar();
  }

  function volver() {
    cerrar();
    seccion.current?.focus();
  }

  function ejecutar(accion: (envio: Envio) => Promise<DatosDeSolicitudServicio>) {
    decision.confirmar();
    const envio = decision.envio();
    negociacion.mutate(() => accion(envio), {
      onSuccess: () => {
        cerrar();
        setLogrado(envio);
      },
    });
  }

  return (
    <section
      className={propios.tarjetaOferta}
      aria-labelledby="titulo-oferta"
      ref={seccion}
      tabIndex={-1}
    >
      <h2 className={propios.tituloDeSeccion} id="titulo-oferta">
        Oferta
      </h2>

      <PreciosDelCaso solicitud={solicitud} />

      {oferta === null ? (
        <p className={propios.explicacion}>
          {idUsuario === solicitud.idPrestador
            ? 'Todavía no enviaste tu oferta. Proponé precio, alcance y horario: no se contrata nada hasta que el cliente la acepte.'
            : `${contraparte} todavía no envió su oferta. Cuando la envíe vas a poder aceptarla, rechazarla o proponer otras condiciones.`}
        </p>
      ) : (
        <div className={propios.ofertaVigente} aria-live="polite">
          <p className={propios.situacionDeOferta}>
            {situacion(oferta, esPropia, abierta, contraparte)}
          </p>
          <CondicionesDeOferta condiciones={oferta} />
        </div>
      )}

      {cambioAlDecidir ? (
        <p className={estilos.aviso} role="alert" ref={aviso} tabIndex={-1}>
          La oferta cambió mientras la revisabas. Estas son las condiciones nuevas: decidí otra vez.
        </p>
      ) : null}
      {negociacion.error !== null && !cambioAlDecidir && paso !== 'ofertar' ? (
        <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
          {negociacion.error.message}
        </p>
      ) : null}

      {paso === 'aceptar' && oferta !== null ? (
        <Confirmacion
          titulo="¿Contratar con estas condiciones?"
          advertencia={
            <>
              {horarioVisible(oferta.fechaServicio)}: {precioDeCondiciones(oferta)}.{' '}
              {cambioDePrecio !== null
                ? `Al enviar el caso el precio publicado era ${cambioDePrecio.antes} y ahora es ${cambioDePrecio.ahora}. `
                : ''}
              Al aceptar queda contratado: se abre el chat y el cliente ve los medios de contacto
              del prestador.
            </>
          }
          textoDeAccion="Sí, contratar"
          enCurso={negociacion.isPending}
          ocupada={negociacion.ocupada}
          alConfirmar={() =>
            ejecutar(async (envio) => {
              const detalle = await aceptarOferta(id, revision);
              alContratar(envio);
              return detalle;
            })
          }
          alCancelar={volver}
          alDesaparecer={decision.alDesaparecer}
        />
      ) : null}
      {paso === 'rechazar' ? (
        <Confirmacion
          titulo="¿Rechazar esta oferta?"
          advertencia="La solicitud sigue abierta y cualquiera de los dos puede proponer otras condiciones."
          textoDeAccion="Sí, rechazar la oferta"
          enCurso={negociacion.isPending}
          ocupada={negociacion.ocupada}
          alConfirmar={() => ejecutar(() => rechazarOferta(id, revision))}
          alCancelar={volver}
          alDesaparecer={decision.alDesaparecer}
        />
      ) : null}
      {paso === 'ofertar' ? (
        <FormularioDeOferta
          solicitud={solicitud}
          enCurso={negociacion.isPending}
          ocupada={negociacion.ocupada}
          fallo={negociacion.error}
          alEnviar={(propuesta) => ejecutar(() => enviarOferta(id, propuesta))}
          alCancelar={volver}
        />
      ) : null}

      {abierta && !cuentaActiva ? (
        <p className={propios.avisoDeConfirmacion} role="status">
          Tu cuenta está restringida y por ahora no puede negociar ni contratar.
        </p>
      ) : null}
      {abierta && cuentaActiva && paso === null ? (
        <div className={propios.acciones}>
          {puedeResponder ? (
            <>
              <Boton
                className={propios.botonDeAccion}
                type="button"
                disabled={negociacion.ocupada}
                onClick={() => abrir('aceptar')}
              >
                Aceptar oferta
              </Boton>
              <Boton
                className={propios.botonDeAccion}
                variante="secundario"
                type="button"
                disabled={negociacion.ocupada}
                onClick={() => abrir('rechazar')}
              >
                Rechazar oferta
              </Boton>
            </>
          ) : null}
          {puedeOfertar ? (
            <Boton
              className={propios.botonDeAccion}
              variante={oferta === null ? 'primario' : 'secundario'}
              type="button"
              disabled={negociacion.ocupada}
              onClick={() => abrir('ofertar')}
            >
              {textoParaOfertar(oferta, puedeResponder)}
            </Boton>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function situacion(
  oferta: Oferta,
  esPropia: boolean,
  abierta: boolean,
  contraparte: string
): string {
  if (!abierta) {
    return 'Última oferta. La solicitud se cerró sin contratar.';
  }
  if (oferta.estado === 'RECHAZADA') {
    return esPropia
      ? `${contraparte} rechazó tu oferta. Podés proponer otras condiciones.`
      : `Rechazaste la oferta de ${contraparte}. Podés proponer otras condiciones.`;
  }
  return esPropia
    ? `Tu oferta espera la respuesta de ${contraparte}.`
    : `${contraparte} te propone estas condiciones.`;
}

function textoParaOfertar(oferta: Oferta | null, puedeResponder: boolean): string {
  if (oferta === null) {
    return 'Enviar una oferta';
  }
  return puedeResponder ? 'Contraofertar' : 'Proponer otras condiciones';
}
