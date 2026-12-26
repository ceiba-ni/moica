import { useEffect, useRef, useState } from 'react';

import { Boton } from '../../../comun/componentes/ui';
import estilos from '../../../comun/estilos/formulario.module.css';
import { precioVisible, textosDelCambio } from '../../../comun/precio';
import { useSesionActual } from '../../auth';
import { aceptarOferta, enviarOferta, rechazarOferta } from '../api';
import { useNegociacion } from '../hooks/useSolicitudes';
import propios from '../paginas/solicitudes.module.css';
import {
  cuentaEstaActiva,
  fechaVisible,
  horarioVisible,
  nombreDeContraparte,
  precioDeCondiciones,
  seContrato,
} from '../presentacion';
import type { DatosDeSolicitudServicio, Oferta } from '../tipos';
import CondicionesDeOferta from './CondicionesDeOferta';
import Confirmacion from './Confirmacion';
import FormularioDeOferta from './FormularioDeOferta';

type Paso = { tipo: 'aceptar' | 'rechazar' | 'ofertar'; revision: number };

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
  const [contratadaAqui, setContratadaAqui] = useState<number | null>(null);
  // El botón que contrató desaparece con la oferta: sin esto el foco vuelve al principio de la
  // página. Solo tras contratar desde aquí; abrir un acuerdo o que contrate la otra persona no.
  const recienContratada = contratada && contratadaAqui === solicitud.idSolicitudServicio;
  useEffect(() => {
    if (recienContratada) {
      titulo.current?.focus();
    }
  }, [recienContratada]);

  if (!contratada && solicitud.estadoActual !== 'PENDIENTE' && solicitud.oferta === null) {
    return null;
  }
  return contratada ? (
    <section className={propios.tarjetaOferta} aria-labelledby="titulo-oferta">
      <h2 className={propios.tituloDeSeccion} id="titulo-oferta" ref={titulo} tabIndex={-1}>
        Acuerdo
      </h2>
      {solicitud.acuerdo === null ? (
        <p className={propios.explicacion}>
          Esta solicitud se contrató antes de que Moica guardara los acuerdos, así que no hay
          condiciones registradas.
        </p>
      ) : (
        <>
          <CondicionesDeOferta condiciones={solicitud.acuerdo} />
          <p className={propios.explicacion}>
            Estas condiciones no cambian aunque cambie el anuncio. Acordado el{' '}
            {fechaVisible(solicitud.acuerdo.fechaAceptacion)}
          </p>
        </>
      )}
      <PreciosDelCaso solicitud={solicitud} />
    </section>
  ) : (
    <SinContratar
      // Lo que se estaba decidiendo en una solicitud no pasa a otra.
      key={solicitud.idSolicitudServicio}
      solicitud={solicitud}
      alContratar={() => setContratadaAqui(solicitud.idSolicitudServicio)}
    />
  );
}

function SinContratar({
  solicitud,
  alContratar,
}: {
  solicitud: DatosDeSolicitudServicio;
  alContratar: () => void;
}) {
  const { oferta, idSolicitudServicio: id } = solicitud;
  const sesion = useSesionActual();
  const idUsuario = sesion.data?.usuario.idUsuario;
  const cuentaActiva = cuentaEstaActiva(sesion.data?.usuario.estadoCuenta);
  const negociacion = useNegociacion(id);
  const [paso, setPaso] = useState<Paso | null>(null);
  const seccion = useRef<HTMLElement>(null);

  const aviso = useRef<HTMLParagraphElement>(null);
  const focoPorRecoger = useRef(false);
  // El instante de entrada identifica la sesión: salir y volver a entrar lo cambia, aun con la misma
  // cuenta. Comparado como número, el mismo instante escrito con otro desfase sigue siendo el mismo.
  const inicioDeSesion = Date.parse(sesion.data?.sesion.fechaInicio ?? '');
  const inicioDeLaDecision = useRef(inicioDeSesion);

  const abierta = solicitud.estadoActual === 'PENDIENTE';
  const revision = oferta?.revision ?? 0;
  const cambioAlDecidir =
    paso !== null && paso.tipo !== 'ofertar' && paso.revision !== revision && abierta;
  const pasoVigente = !abierta || cambioAlDecidir ? null : paso;
  const contraparte = nombreDeContraparte(solicitud, idUsuario);
  const esPropia = oferta !== null && oferta.idAutor === idUsuario;
  const puedeResponder = oferta !== null && oferta.estado === 'VIGENTE' && !esPropia;
  const puedeOfertar = oferta !== null || idUsuario === solicitud.idPrestador;

  const cambioDePrecio = cambioDelPublicado(solicitud);

  // La confirmación se descarta si llega otra oferta. Si se llevó el foco, lo recoge el aviso;
  // si la persona ya estaba en otro control, o decidió antes de volver a entrar, no se le mueve.
  useEffect(() => {
    if (
      cambioAlDecidir &&
      focoPorRecoger.current &&
      inicioDeLaDecision.current === inicioDeSesion
    ) {
      aviso.current?.focus();
    }
  }, [cambioAlDecidir, inicioDeSesion]);

  function abrir(tipo: Paso['tipo']) {
    negociacion.reset();
    focoPorRecoger.current = false;
    inicioDeLaDecision.current = inicioDeSesion;
    setPaso({ tipo, revision });
  }

  function cerrar() {
    negociacion.reset();
    setPaso(null);
    seccion.current?.focus();
  }

  function ejecutar(accion: () => Promise<DatosDeSolicitudServicio>) {
    negociacion.mutate(accion, { onSuccess: cerrar });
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
      {negociacion.error !== null && !cambioAlDecidir && pasoVigente?.tipo !== 'ofertar' ? (
        <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
          {negociacion.error.message}
        </p>
      ) : null}

      {pasoVigente?.tipo === 'aceptar' && oferta !== null ? (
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
          alConfirmar={() => {
            // Confirmar es decidir ahora, aunque la pregunta se abriera antes de volver a entrar.
            inicioDeLaDecision.current = inicioDeSesion;
            ejecutar(async () => {
              const detalle = await aceptarOferta(id, pasoVigente.revision);
              alContratar();
              return detalle;
            });
          }}
          alCancelar={cerrar}
          alDesaparecer={(conElFoco) => {
            focoPorRecoger.current = conElFoco;
          }}
        />
      ) : null}
      {pasoVigente?.tipo === 'rechazar' ? (
        <Confirmacion
          titulo="¿Rechazar esta oferta?"
          advertencia="La solicitud sigue abierta y cualquiera de los dos puede proponer otras condiciones."
          textoDeAccion="Sí, rechazar la oferta"
          enCurso={negociacion.isPending}
          ocupada={negociacion.ocupada}
          alConfirmar={() => ejecutar(() => rechazarOferta(id, pasoVigente.revision))}
          alCancelar={cerrar}
        />
      ) : null}
      {pasoVigente?.tipo === 'ofertar' ? (
        <FormularioDeOferta
          solicitud={solicitud}
          enCurso={negociacion.isPending}
          ocupada={negociacion.ocupada}
          fallo={negociacion.error}
          alEnviar={(propuesta) => ejecutar(() => enviarOferta(id, propuesta))}
          alCancelar={cerrar}
        />
      ) : null}

      {abierta && !cuentaActiva ? (
        <p className={propios.avisoDeConfirmacion} role="status">
          Tu cuenta está restringida y por ahora no puede negociar ni contratar.
        </p>
      ) : null}
      {abierta && cuentaActiva && pasoVigente === null ? (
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

/** Qué cambió en el anuncio desde que se envió el caso, o `null` si nada o no se sabe. */
function cambioDelPublicado({
  precioCambio,
  precioVisto,
  precioVigente,
}: DatosDeSolicitudServicio) {
  return precioCambio && precioVisto !== null ? textosDelCambio(precioVisto, precioVigente) : null;
}

/** El precio que tenía el cliente delante y, si cambió, el publicado ahora. */
function PreciosDelCaso({ solicitud }: { solicitud: DatosDeSolicitudServicio }) {
  const cambio = cambioDelPublicado(solicitud);
  return (
    <dl className={propios.preciosDelCaso}>
      <div className={propios.datoDeInfo}>
        <dt className={propios.etiquetaDeDato}>Precio al enviar la solicitud</dt>
        <dd className={propios.valorDeDato}>
          {solicitud.precioVisto === null
            ? 'No quedó registrado'
            : (cambio?.antes ?? precioVisible(solicitud.precioVisto))}
        </dd>
      </div>
      {cambio !== null ? (
        <div className={propios.datoDeInfo}>
          <dt className={propios.etiquetaDeDato}>Precio publicado ahora</dt>
          <dd className={propios.valorDeDato}>{cambio.ahora}</dd>
        </div>
      ) : null}
    </dl>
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
