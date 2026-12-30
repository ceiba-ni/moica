import { zodResolver } from '@hookform/resolvers/zod';
import type { UseMutationResult } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';

import { ErrorDeApi } from '../../../comun/api';
import { claseDeEntrada } from '../../../comun/estilos/estilosDeFormulario';
import estilos from '../../../comun/estilos/formulario.module.css';
import secciones from '../../../comun/estilos/secciones.module.css';
import { esquemaDeReporte, type CamposDeReporte } from '../esquemas';
import type { ReporteAPresentar } from '../tipos';
import propios from './reporte.module.css';

/** Topes de la aplicación, los mismos que valida `ReporteAPresentar` en el backend. */
const MAXIMO_MOTIVO = 120;
const MAXIMO_DESCRIPCION = 3000;

/**
 * Motivo y descripción de un reporte. Lo comparten la solicitud y los comentarios publicados.
 *
 * Con `bloqueo` no se puede enviar y se dice por qué, pero lo escrito sigue ahí. Si lo que bloquea es
 * justo la respuesta al envío, `bloqueoPorElFallo` lo cuenta una sola vez, como el error que es.
 */
export default function FormularioDeReporte({
  envio,
  explicacion,
  bloqueo,
  bloqueoPorElFallo = false,
  textoDeCancelar = 'Volver',
  alCancelar,
}: {
  envio: Pick<
    UseMutationResult<unknown, Error, ReporteAPresentar>,
    'error' | 'isPending' | 'isSuccess' | 'mutate'
  >;
  explicacion: string;
  bloqueo?: string | undefined;
  bloqueoPorElFallo?: boolean;
  textoDeCancelar?: string;
  alCancelar: () => void;
}) {
  const idDelMotivo = useId();
  const idDeLaDescripcion = useId();
  const idDelContador = useId();
  const idDelBloqueo = useId();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CamposDeReporte>({
    resolver: zodResolver(esquemaDeReporte),
    defaultValues: { motivo: '', descripcion: '' },
  });

  // El contador vive en su propio estado y no en `watch()`: esa función de React
  // Hook Form no se puede memoizar sin arriesgar una interfaz obsoleta, y aquí
  // basta con contar lo que se escribe en un solo campo.
  const [caracteres, setCaracteres] = useState(0);
  const campoDeDescripcion = register('descripcion');
  const falloAlEnviar = envio.error;
  // Confirmado cuenta tambien como en curso: entre el 201 y el estado nuevo la
  // consulta todavia dice que no hay caso, asi que el formulario seguiria en
  // pantalla con los campos rehabilitados. Rehabilitarlo ahi invita a un
  // segundo envio que solo puede acabar en conflicto.
  const enCurso = envio.isPending || envio.isSuccess;
  const unSoloAviso = bloqueo !== undefined && bloqueoPorElFallo;

  return (
    <form
      className={estilos.formulario}
      // Nada se limpia hasta que el backend confirma: si falla la red, el motivo
      // y la descripción siguen ahí para reintentar sin volver a escribirlos.
      onSubmit={(evento) =>
        void handleSubmit((campos) => {
          if (enCurso || bloqueo !== undefined) {
            return;
          }
          envio.mutate({ motivo: campos.motivo.trim(), descripcion: campos.descripcion.trim() });
        })(evento)
      }
      noValidate
    >
      {bloqueo === undefined ? (
        <p className={secciones.explicacion}>{explicacion}</p>
      ) : unSoloAviso ? null : (
        <p className={estilos.aviso} id={idDelBloqueo} role="status">
          {bloqueo}
        </p>
      )}

      {falloAlEnviar !== null ? (
        <p
          className={`${estilos.aviso} ${estilos.avisoDeError}`}
          id={unSoloAviso ? idDelBloqueo : undefined}
          role="alert"
        >
          {unSoloAviso
            ? bloqueo
            : falloAlEnviar instanceof ErrorDeApi
              ? falloAlEnviar.message
              : 'No pudimos abrir el caso. Lo que escribiste sigue aquí.'}
        </p>
      ) : null}

      <div className={estilos.campo}>
        <label className={estilos.etiqueta} htmlFor={idDelMotivo}>
          Motivo
        </label>
        <input
          className={claseDeEntrada(errors.motivo !== undefined)}
          id={idDelMotivo}
          type="text"
          maxLength={MAXIMO_MOTIVO}
          disabled={enCurso}
          aria-invalid={errors.motivo !== undefined}
          aria-describedby={errors.motivo === undefined ? undefined : `${idDelMotivo}-error`}
          {...register('motivo')}
        />
        {errors.motivo !== undefined && (
          <p className={estilos.error} id={`${idDelMotivo}-error`} role="alert">
            {errors.motivo.message}
          </p>
        )}
      </div>

      <div className={estilos.campo}>
        <label className={estilos.etiqueta} htmlFor={idDeLaDescripcion}>
          Descripción
        </label>
        <textarea
          className={`${claseDeEntrada(errors.descripcion !== undefined)} ${propios.area}`}
          id={idDeLaDescripcion}
          rows={4}
          maxLength={MAXIMO_DESCRIPCION}
          disabled={enCurso}
          aria-invalid={errors.descripcion !== undefined}
          // El contador va siempre en la descripcion: con dos campos de texto,
          // uno suelto al pie no dice de cual habla.
          aria-describedby={
            errors.descripcion === undefined
              ? idDelContador
              : `${idDeLaDescripcion}-error ${idDelContador}`
          }
          {...campoDeDescripcion}
          onChange={(evento) => {
            setCaracteres(evento.target.value.trim().length);
            void campoDeDescripcion.onChange(evento);
          }}
        />
        {errors.descripcion !== undefined && (
          <p className={estilos.error} id={`${idDeLaDescripcion}-error`} role="alert">
            {errors.descripcion.message}
          </p>
        )}
      </div>

      <div className={propios.pie}>
        <span className={propios.contador} id={idDelContador}>
          {caracteres} de {MAXIMO_DESCRIPCION} caracteres
        </span>
        <div className={propios.acciones}>
          <button
            className={estilos.boton}
            type="submit"
            disabled={enCurso || bloqueo !== undefined}
            aria-describedby={bloqueo === undefined ? undefined : idDelBloqueo}
          >
            {enCurso ? 'Enviando…' : 'Enviar reporte'}
          </button>
          <button
            className={secciones.botonSecundario}
            type="button"
            disabled={enCurso}
            onClick={alCancelar}
          >
            {textoDeCancelar}
          </button>
        </div>
      </div>
    </form>
  );
}
