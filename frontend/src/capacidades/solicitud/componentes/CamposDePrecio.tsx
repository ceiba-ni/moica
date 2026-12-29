import { useId } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';

import { Entrada } from '../../../comun/componentes/ui';
import { claseDeEntrada } from '../../../comun/estilos/estilosDeFormulario';
import estilos from '../../../comun/estilos/formulario.module.css';
import { MAXIMO_DE_UNIDAD, UNIDADES_PARA_ELEGIR } from '../../../comun/precio';
import type { CamposDelPrecio } from '../esquemas';

/** Importe, unidad y cantidad de una oferta o de un cambio. Va dentro de un `FormProvider`. */
export default function CamposDePrecio({ enCurso }: { enCurso: boolean }) {
  const id = useId();
  const {
    register,
    control,
    setValue,
    clearErrors,
    formState: { errors },
  } = useFormContext<CamposDelPrecio>();
  const unidad = useWatch({ control, name: 'unidadPrecio' });

  function alCambiarUnidad() {
    clearErrors(['unidadPersonalizada', 'cantidad']);
    setValue('unidadPersonalizada', '');
    setValue('cantidad', '');
  }

  return (
    <>
      <div className={estilos.campo}>
        <label className={estilos.etiqueta} htmlFor={`${id}-importe`}>
          Importe en córdobas
        </label>
        <Entrada
          id={`${id}-importe`}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          disabled={enCurso}
          mensajeDeError={errors.importe?.message}
          {...register('importe')}
        />
      </div>

      <div className={estilos.campo}>
        <label className={estilos.etiqueta} htmlFor={`${id}-unidad`}>
          Unidad
        </label>
        <select
          className={claseDeEntrada(errors.unidadPrecio !== undefined)}
          id={`${id}-unidad`}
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
          <label className={estilos.etiqueta} htmlFor={`${id}-propia`}>
            Nombre de la unidad
          </label>
          <Entrada
            id={`${id}-propia`}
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
          <label className={estilos.etiqueta} htmlFor={`${id}-cantidad`}>
            Cantidad (opcional)
          </label>
          <Entrada
            id={`${id}-cantidad`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            disabled={enCurso}
            aria-describedby={`${id}-pista`}
            mensajeDeError={errors.cantidad?.message}
            {...register('cantidad')}
          />
          <p className={estilos.pista} id={`${id}-pista`}>
            Con la cantidad se calcula el total. Sin ella, es una tarifa.
          </p>
        </div>
      )}
    </>
  );
}
