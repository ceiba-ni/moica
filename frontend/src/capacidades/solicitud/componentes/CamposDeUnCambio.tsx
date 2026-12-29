import { useId } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';

import { Entrada } from '../../../comun/componentes/ui';
import { claseDeEntrada } from '../../../comun/estilos/estilosDeFormulario';
import estilos from '../../../comun/estilos/formulario.module.css';
import { leerImporte } from '../../../comun/precio';
import { cambiaPrecio, conElPrecio, diferenciaEnPalabras, montoDe } from '../acuerdos';
import { MAXIMO_DE_MOTIVO, type CamposDeCambio } from '../esquemas';
import { horarioVisible } from '../presentacion';
import type { CondicionesDeServicio } from '../tipos';
import estilosDeAcuerdo from './acuerdo.module.css';
import CamposDePrecio from './CamposDePrecio';

/** Se marca qué cambia y solo eso se pide. Va dentro del `FormProvider` de su formulario. */
export default function CamposDeUnCambio({
  vigente,
  contraparte,
  enCurso,
}: {
  vigente: CondicionesDeServicio;
  contraparte: string;
  enCurso: boolean;
}) {
  const id = useId();
  const {
    register,
    formState: { errors },
  } = useFormContext<CamposDeCambio>();
  const [conPrecio, conHorario, conAlcance] = useWatch<
    CamposDeCambio,
    ['cambiaPrecio', 'cambiaHorario', 'cambiaAlcance']
  >({ name: ['cambiaPrecio', 'cambiaHorario', 'cambiaAlcance'] });

  return (
    <>
      <QueCambia vigente={vigente} enCurso={enCurso} />
      {conPrecio ? (
        <div className={estilosDeAcuerdo.campos}>
          <CamposDePrecio enCurso={enCurso} />
        </div>
      ) : null}
      {conHorario ? (
        <div className={estilos.campo}>
          <label className={estilos.etiqueta} htmlFor={`${id}-horario`}>
            Fecha y hora nuevas
          </label>
          <Entrada
            id={`${id}-horario`}
            type="datetime-local"
            disabled={enCurso}
            aria-describedby={`${id}-pista-horario`}
            mensajeDeError={errors.horario?.message}
            {...register('horario')}
          />
          <p className={estilos.pista} id={`${id}-pista-horario`}>
            En hora de Nicaragua.
          </p>
        </div>
      ) : null}
      {conAlcance ? <TextoLargo campo="alcance" etiqueta="Qué incluye" enCurso={enCurso} /> : null}
      <TextoLargo
        campo="motivo"
        etiqueta="Por qué lo proponés"
        pista={`${contraparte} lo va a leer. Si se acepta, queda en la constancia: no pongas teléfonos ni direcciones.`}
        enCurso={enCurso}
      />
      <ComoQuedaria vigente={vigente} contraparte={contraparte} />
    </>
  );
}

function QueCambia({ vigente, enCurso }: { vigente: CondicionesDeServicio; enCurso: boolean }) {
  const id = useId();
  const {
    register,
    formState: { errors },
  } = useFormContext<CamposDeCambio>();
  const error = errors.cambiaPrecio?.message;
  const opciones = [
    ['cambiaPrecio', 'Precio', `Vigente: ${montoDe(vigente)}`],
    ['cambiaHorario', 'Horario', `Vigente: ${horarioVisible(vigente.fechaServicio)}`],
    ['cambiaAlcance', 'Qué incluye', 'Tareas, materiales y transporte'],
  ] as const;

  return (
    <fieldset
      className={estilosDeAcuerdo.grupo}
      aria-describedby={error === undefined ? undefined : `${id}-error`}
    >
      <legend>¿Qué querés cambiar?</legend>
      {opciones.map(([campo, nombre, hoy]) => (
        <label key={campo} className={estilosDeAcuerdo.opcion}>
          <input
            type="checkbox"
            disabled={enCurso}
            aria-invalid={campo === 'cambiaPrecio' && error !== undefined}
            {...register(campo)}
          />
          <span>
            <strong>{nombre}</strong>
            <span className={estilosDeAcuerdo.suave}>{hoy}</span>
          </span>
        </label>
      ))}
      {error !== undefined ? (
        <p className={estilos.error} id={`${id}-error`} role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

function TextoLargo({
  campo,
  etiqueta,
  pista,
  enCurso,
}: {
  campo: 'alcance' | 'motivo';
  etiqueta: string;
  pista?: string;
  enCurso: boolean;
}) {
  const id = useId();
  const {
    register,
    formState: { errors },
  } = useFormContext<CamposDeCambio>();
  const error = errors[campo]?.message;
  const descritoPor = [
    pista === undefined ? null : `${id}-pista`,
    error === undefined ? null : `${id}-error`,
  ].filter((parte) => parte !== null);

  return (
    <div className={estilos.campo}>
      <label className={estilos.etiqueta} htmlFor={id}>
        {etiqueta}
      </label>
      <textarea
        className={claseDeEntrada(error !== undefined)}
        id={id}
        rows={campo === 'alcance' ? 5 : 3}
        maxLength={campo === 'alcance' ? 3000 : MAXIMO_DE_MOTIVO}
        disabled={enCurso}
        aria-invalid={error !== undefined}
        aria-describedby={descritoPor.length > 0 ? descritoPor.join(' ') : undefined}
        {...register(campo)}
      />
      {pista !== undefined ? (
        <p className={estilos.pista} id={`${id}-pista`}>
          {pista}
        </p>
      ) : null}
      {error !== undefined ? (
        <p className={estilos.error} id={`${id}-error`} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Cuánto se pagaría, mientras se escribe. */
function ComoQuedaria({
  vigente,
  contraparte,
}: {
  vigente: CondicionesDeServicio;
  contraparte: string;
}) {
  const valores = useWatch<CamposDeCambio>();
  const importe = leerImporte((valores.importe ?? '').trim());
  const cantidad = (valores.cantidad ?? '').trim();
  // Vacía es una tarifa; una que no se entiende no: mostrarla como tarifa escondería el error.
  const cantidadIlegible = cantidad !== '' && leerImporte(cantidad) === null;
  const nuevo =
    importe === null || cantidadIlegible
      ? null
      : conElPrecio(vigente, {
          importe,
          unidadPrecio: valores.unidadPrecio ?? vigente.unidadPrecio,
          unidadPersonalizada: valores.unidadPersonalizada?.trim() || null,
          cantidad: leerImporte(cantidad),
        });

  return (
    <div className={estilosDeAcuerdo.resultado} aria-live="polite">
      <p>
        <strong>
          {valores.cambiaPrecio !== true
            ? `El precio sigue en ${montoDe(vigente)}.`
            : nuevo === null
              ? `${cantidadIlegible ? 'Revisá la cantidad' : 'Escribí el importe'} para ver cuánto quedaría.`
              : cambiaPrecio(vigente, nuevo)
                ? `Quedaría en ${montoDe(nuevo)} (${diferenciaEnPalabras(vigente, nuevo)}).`
                : `El precio sigue en ${montoDe(vigente)}.`}
        </strong>
      </p>
      <p className={estilosDeAcuerdo.suave}>
        Vale solo si {contraparte} lo acepta. Mientras tanto sigue vigente el acuerdo de{' '}
        {montoDe(vigente)}.
      </p>
    </div>
  );
}
