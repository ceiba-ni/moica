import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { ErrorDeApi } from '../../../comun/api';
import { Boton, Entrada } from '../../../comun/componentes/ui';
import { claseDeEntrada } from '../../../comun/estilos/estilosDeFormulario';
import estilos from '../../../comun/estilos/formulario.module.css';
import { MAXIMO_DE_UNIDAD, UNIDADES_PARA_ELEGIR } from '../../../comun/precio';
import { esquemaDeOferta, type CamposDeOferta, type DatosValidadosDeOferta } from '../esquemas';
import propios from '../paginas/solicitudes.module.css';
import { horarioParaElCampo } from '../presentacion';
import type { DatosDeSolicitudServicio, OfertaAProponer } from '../tipos';

/**
 * Precio, alcance y horario de una propuesta.
 *
 * Parte de la última oferta, o del precio que el cliente vio si todavía no hay ninguna. Si la otra
 * persona propone algo mientras se escribe, no se envía encima: primero hay que ver lo nuevo.
 */
export default function FormularioDeOferta({
  solicitud,
  enCurso,
  ocupada,
  fallo,
  alEnviar,
  alCancelar,
}: {
  solicitud: DatosDeSolicitudServicio;
  enCurso: boolean;
  /** Hay una orden en curso sobre la solicitud, esta u otra. */
  ocupada: boolean;
  fallo: Error | null;
  alEnviar: (oferta: OfertaAProponer) => void;
  alCancelar: () => void;
}) {
  const revisionActual = solicitud.oferta?.revision ?? 0;
  const [revisionVista, setRevisionVista] = useState(revisionActual);
  const cambio = revisionVista !== revisionActual;
  const {
    register,
    control,
    handleSubmit,
    setError,
    setFocus,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm<CamposDeOferta, unknown, DatosValidadosDeOferta>({
    resolver: zodResolver(esquemaDeOferta),
    mode: 'onBlur',
    defaultValues: valoresIniciales(solicitud),
  });
  const unidad = useWatch({ control, name: 'unidadPrecio' });

  useEffect(() => setFocus('importe'), [setFocus]);
  useEffect(() => {
    if (fallo instanceof ErrorDeApi) {
      fallo.errores.forEach(({ campo, mensaje }) => {
        const propio = campo === 'fechaServicio' ? 'horario' : campo;
        if (esCampo(propio)) {
          setError(propio, { message: mensaje });
        }
      });
    }
  }, [fallo, setError]);

  function alCambiarUnidad() {
    clearErrors(['unidadPersonalizada', 'cantidad']);
    setValue('unidadPersonalizada', '');
    setValue('cantidad', '');
  }

  return (
    <form
      className={propios.formularioDeContratacion}
      aria-label={revisionActual === 0 ? 'Enviar oferta' : 'Proponer otras condiciones'}
      onSubmit={(evento) =>
        void handleSubmit((oferta) => {
          if (!cambio && !ocupada) {
            alEnviar({ ...oferta, revisionVista });
          }
        })(evento)
      }
      noValidate
    >
      {cambio ? (
        <div className={estilos.aviso} role="alert">
          <p>
            La otra persona cambió la oferta mientras escribías. Revisá arriba las condiciones
            nuevas; lo que escribiste sigue aquí.
          </p>
          <button
            className={estilos.enlaceDeTexto}
            type="button"
            onClick={() => setRevisionVista(revisionActual)}
          >
            Ya las revisé, quiero proponer igual
          </button>
        </div>
      ) : null}
      {!cambio && fallo !== null && !(fallo instanceof ErrorDeApi && fallo.errores.length > 0) ? (
        <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
          {fallo instanceof ErrorDeApi
            ? fallo.message
            : 'No pudimos enviar la oferta. Lo que escribiste sigue aquí.'}
        </p>
      ) : null}

      <div className={estilos.campo}>
        <label className={estilos.etiqueta} htmlFor="importe-oferta">
          Importe en córdobas
        </label>
        <Entrada
          id="importe-oferta"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          disabled={enCurso}
          mensajeDeError={errors.importe?.message}
          {...register('importe')}
        />
      </div>

      <div className={estilos.campo}>
        <label className={estilos.etiqueta} htmlFor="unidad-oferta">
          Unidad
        </label>
        <select
          className={claseDeEntrada(errors.unidadPrecio !== undefined)}
          id="unidad-oferta"
          disabled={enCurso}
          {...register('unidadPrecio', { onChange: alCambiarUnidad })}
        >
          {UNIDADES_PARA_ELEGIR.map((opcion) => (
            <option key={opcion.valor} value={opcion.valor}>
              {opcion.etiqueta}
            </option>
          ))}
        </select>
      </div>

      {unidad === 'OTRA' && (
        <div className={estilos.campo}>
          <label className={estilos.etiqueta} htmlFor="unidad-propia-oferta">
            Nombre de la unidad
          </label>
          <Entrada
            id="unidad-propia-oferta"
            type="text"
            autoComplete="off"
            maxLength={MAXIMO_DE_UNIDAD}
            disabled={enCurso}
            mensajeDeError={errors.unidadPersonalizada?.message}
            {...register('unidadPersonalizada')}
          />
        </div>
      )}

      {unidad !== 'TRABAJO' && (
        <div className={estilos.campo}>
          <label className={estilos.etiqueta} htmlFor="cantidad-oferta">
            Cantidad (opcional)
          </label>
          <Entrada
            id="cantidad-oferta"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            disabled={enCurso}
            aria-describedby="pista-cantidad-oferta"
            mensajeDeError={errors.cantidad?.message}
            {...register('cantidad')}
          />
          <p className={estilos.pista} id="pista-cantidad-oferta">
            Con la cantidad se calcula el total. Sin ella, la oferta es una tarifa.
          </p>
        </div>
      )}

      <div className={estilos.campo}>
        <label className={estilos.etiqueta} htmlFor="horario-oferta">
          Fecha y hora del servicio
        </label>
        <Entrada
          id="horario-oferta"
          type="datetime-local"
          disabled={enCurso}
          aria-describedby="pista-horario-oferta"
          mensajeDeError={errors.horario?.message}
          {...register('horario')}
        />
        <p className={estilos.pista} id="pista-horario-oferta">
          En hora de Nicaragua.
        </p>
      </div>

      <div className={estilos.campo}>
        <label className={estilos.etiqueta} htmlFor="alcance-oferta">
          Qué incluye
        </label>
        <textarea
          className={claseDeEntrada(errors.alcance !== undefined)}
          id="alcance-oferta"
          rows={4}
          maxLength={3000}
          disabled={enCurso}
          aria-invalid={errors.alcance !== undefined}
          aria-describedby={errors.alcance === undefined ? undefined : 'error-alcance-oferta'}
          {...register('alcance')}
        />
        {errors.alcance !== undefined && (
          <p className={estilos.error} id="error-alcance-oferta" role="alert">
            {errors.alcance.message}
          </p>
        )}
      </div>

      <div className={propios.acciones}>
        <Boton className={propios.botonDeAccion} type="submit" disabled={ocupada || cambio}>
          {enCurso ? 'Enviando…' : 'Enviar oferta'}
        </Boton>
        <Boton
          className={propios.botonDeAccion}
          variante="secundario"
          type="button"
          disabled={enCurso}
          onClick={alCancelar}
        >
          Volver
        </Boton>
      </div>
    </form>
  );
}

function valoresIniciales({ oferta, precioVisto }: DatosDeSolicitudServicio): CamposDeOferta {
  if (oferta !== null) {
    return {
      importe: String(oferta.importe),
      unidadPrecio: oferta.unidadPrecio,
      unidadPersonalizada: oferta.unidadPersonalizada ?? '',
      cantidad: oferta.cantidad === null ? '' : String(oferta.cantidad),
      alcance: oferta.alcance,
      horario: horarioParaElCampo(oferta.fechaServicio),
    };
  }
  return {
    importe: precioVisto?.precioReferencia != null ? String(precioVisto.precioReferencia) : '',
    unidadPrecio: precioVisto?.unidadPrecio ?? 'TRABAJO',
    unidadPersonalizada: precioVisto?.unidadPersonalizada ?? '',
    cantidad: '',
    alcance: '',
    horario: '',
  };
}

const CAMPOS = [
  'importe',
  'unidadPrecio',
  'unidadPersonalizada',
  'cantidad',
  'alcance',
  'horario',
] as const satisfies ReadonlyArray<keyof CamposDeOferta>;

function esCampo(campo: string): campo is keyof CamposDeOferta {
  return (CAMPOS as readonly string[]).includes(campo);
}
