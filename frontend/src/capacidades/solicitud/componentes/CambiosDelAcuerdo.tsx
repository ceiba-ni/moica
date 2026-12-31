import { useRef, useState, type ReactNode } from 'react';

import { Boton } from '../../../comun/componentes/ui';
import estilos from '../../../comun/estilos/formulario.module.css';
import { useSesionActual } from '../../auth';
import {
  cambiaHorario,
  cambiaPrecio,
  cambioPendiente,
  desenlaceDelCambio,
  montoDe,
  nombreDelCambio,
  versionDelAcuerdo,
} from '../acuerdos';
import { proponerAjuste, responderAjuste } from '../api';
import { useDecision, useFocoDelResultado, type Envio } from '../hooks/useDecision';
import { useNegociacion } from '../hooks/useSolicitudes';
import propios from '../paginas/solicitudes.module.css';
import { cuentaEstaActiva, nombreDeContraparte } from '../presentacion';
import type { Acuerdo, Ajuste, DatosDeSolicitudServicio } from '../tipos';
import estilosDeAcuerdo from './acuerdo.module.css';
import CambioPropuesto from './CambioPropuesto';
import Confirmacion from './Confirmacion';
import FormularioDeCambio from './FormularioDeCambio';

type Paso = 'aceptar' | 'rechazar' | 'retirar' | 'proponer';

/**
 * Proponer un cambio del acuerdo y responder el que está pendiente.
 *
 * Mientras nadie acepta rige el mismo acuerdo. Aceptar vale para el cambio que la persona tenía
 * delante: si llega otro, o lo retiran, la confirmación se descarta.
 */
export default function CambiosDelAcuerdo({
  solicitud,
  vigente,
  children,
}: {
  solicitud: DatosDeSolicitudServicio;
  vigente: Acuerdo;
  /** Más acciones sobre el acuerdo, junto a la de proponer. */
  children?: ReactNode;
}) {
  const { ajuste, idSolicitudServicio: id } = solicitud;
  const sesion = useSesionActual();
  const idUsuario = sesion.data?.usuario.idUsuario;
  const cuentaActiva = cuentaEstaActiva(sesion.data?.usuario.estadoCuenta);
  const contraparte = nombreDeContraparte(solicitud, idUsuario);
  const abierta = solicitud.estadoActual === 'ACEPTADA';
  const pendiente = cambioPendiente(solicitud);
  const orden = useNegociacion(id);
  const zona = useRef<HTMLDivElement>(null);
  const [logrado, setLogrado] = useState<Envio | null>(null);
  useFocoDelResultado(zona, logrado);
  const { paso, cambioAlDecidir, aviso, ...decision } = useDecision<Paso>({
    version: versionDelAcuerdo(solicitud),
    abierta,
    deEscribir: 'proponer',
  });
  const desenlace = desenlaceDelCambio(solicitud, vigente, idUsuario);

  function abrir(tipo: Paso) {
    orden.reset();
    decision.abrir(tipo);
  }

  function cerrar() {
    orden.reset();
    decision.cerrar();
  }

  function volver() {
    cerrar();
    zona.current?.focus();
  }

  function ejecutar(accion: () => Promise<DatosDeSolicitudServicio>) {
    decision.confirmar();
    const envio = decision.envio();
    orden.mutate(accion, {
      onSuccess: () => {
        cerrar();
        setLogrado(envio);
      },
    });
  }

  const boton = (texto: string, tipo: Paso, variante: 'primario' | 'secundario' | 'contorno') => (
    <Boton
      className={propios.botonDeAccion}
      variante={variante}
      type="button"
      disabled={orden.ocupada}
      onClick={() => abrir(tipo)}
    >
      {texto}
    </Boton>
  );

  return (
    <div
      className={propios.confirmacion}
      role="group"
      aria-label="Cambios del acuerdo"
      ref={zona}
      tabIndex={-1}
    >
      <p className={estilosDeAcuerdo.soloLectores} role="status">
        {anuncioDe(ajuste, vigente, idUsuario, contraparte)}
      </p>
      {desenlace !== null && paso !== 'proponer' ? (
        <p className={estilos.aviso} role="status">
          {desenlace}
        </p>
      ) : null}
      {cambioAlDecidir ? (
        <p className={estilos.aviso} role="alert" ref={aviso} tabIndex={-1}>
          Algo cambió mientras decidías. Esto es lo que hay ahora: revisalo y decidí otra vez.
        </p>
      ) : null}
      {orden.error !== null && !cambioAlDecidir && paso !== 'proponer' ? (
        <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
          {orden.error.message}
        </p>
      ) : null}

      {pendiente !== null && paso !== 'proponer' ? (
        <CambioPropuesto
          cambio={pendiente}
          vigente={vigente}
          esPropio={pendiente.idAutor === idUsuario}
          contraparte={contraparte}
        >
          {paso !== null ? (
            <Confirmacion
              key={paso}
              {...preguntaDe(paso, vigente, pendiente, contraparte)}
              enCurso={orden.isPending}
              ocupada={orden.ocupada}
              alConfirmar={() =>
                ejecutar(() => responderAjuste(id, pendiente.revision, RESPUESTAS[paso]))
              }
              alCancelar={volver}
              alDesaparecer={decision.alDesaparecer}
            />
          ) : cuentaActiva ? (
            <div className={propios.acciones}>
              {pendiente.idAutor === idUsuario ? (
                <>
                  {boton('Corregir la propuesta', 'proponer', 'secundario')}
                  {boton('Retirar la propuesta', 'retirar', 'secundario')}
                </>
              ) : (
                <>
                  {boton('Aceptar el cambio', 'aceptar', 'primario')}
                  {boton('Proponer otra cosa', 'proponer', 'secundario')}
                  {boton('Rechazar', 'rechazar', 'secundario')}
                </>
              )}
            </div>
          ) : null}
        </CambioPropuesto>
      ) : null}

      {abierta && !cuentaActiva ? (
        <p className={propios.avisoDeConfirmacion} role="status">
          Tu cuenta está restringida y por ahora no puede cambiar acuerdos.
        </p>
      ) : null}
      {paso === 'proponer' ? (
        <FormularioDeCambio
          vigente={vigente}
          ajuste={ajuste}
          idUsuario={idUsuario}
          contraparte={contraparte}
          enCurso={orden.isPending}
          ocupada={orden.ocupada}
          fallo={orden.error}
          alEnviar={(cambio) => ejecutar(() => proponerAjuste(id, cambio))}
          alRevisar={orden.reset}
          alCancelar={volver}
        />
      ) : (
        <div className={propios.acciones}>
          {abierta && cuentaActiva && pendiente === null
            ? boton('Proponer un cambio', 'proponer', 'contorno')
            : null}
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * Lo que acaba de pasar, para quien no ve la pantalla: lo de la otra persona llega solo, sin
 * recargar, y lo propio reemplaza al botón que tenía el foco.
 */
function anuncioDe(
  ajuste: Ajuste | null,
  vigente: Acuerdo,
  idUsuario: number | undefined,
  contraparte: string
): string {
  const esPropio = ajuste?.idAutor === idUsuario;
  switch (ajuste?.estado) {
    case 'VIGENTE':
      return esPropio
        ? `Propusiste ${nombreDelCambio(vigente, ajuste)}. Falta que responda ${contraparte}.`
        : `${contraparte} propone ${nombreDelCambio(vigente, ajuste)}.`;
    case 'ACEPTADO':
      return `${esPropio ? `${contraparte} aceptó tu propuesta` : 'Aceptaste el cambio'}. El acuerdo es de ${montoDe(vigente)}.`;
    default:
      return '';
  }
}

const RESPUESTAS = { aceptar: 'aceptacion', rechazar: 'rechazo', retirar: 'retiro' } as const;

/** Qué se pregunta antes de cada respuesta, siempre con el monto que queda. */
function preguntaDe(
  paso: keyof typeof RESPUESTAS,
  vigente: Acuerdo,
  propuesto: Ajuste,
  contraparte: string
) {
  switch (paso) {
    case 'aceptar':
      return {
        titulo: cambiaPrecio(vigente, propuesto)
          ? `¿Aceptar el cambio a ${montoDe(propuesto)}?`
          : cambiaHorario(vigente, propuesto)
            ? '¿Aceptar el horario nuevo?'
            : '¿Aceptar este cambio?',
        advertencia: `Reemplaza al acuerdo de ${montoDe(vigente)}, que queda en el historial. Los dos van a ver el acuerdo ${vigente.numero + 1}.`,
        textoDeAccion: 'Sí, aceptar el cambio',
      };
    case 'rechazar':
      return {
        titulo: '¿Rechazar este cambio?',
        advertencia: `Sigue vigente el acuerdo de ${montoDe(vigente)}. Después cualquiera de los dos puede proponer otra cosa.`,
        textoDeAccion: 'Sí, rechazar el cambio',
      };
    case 'retirar':
      return {
        titulo: '¿Retirar tu propuesta?',
        advertencia: `${contraparte} ya no va a poder aceptarla. Sigue vigente el acuerdo de ${montoDe(vigente)}.`,
        textoDeAccion: 'Sí, retirar la propuesta',
      };
  }
}
