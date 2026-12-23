import { useWatch, type UseFormReturn } from 'react-hook-form';

import { Entrada } from '../../../comun/componentes/ui';
import {
  explicacionDelPrecio,
  importeVisible,
  MAXIMO_DE_UNIDAD,
  negociacionVisible,
  precioVisible,
} from '../../../comun/precio';
import { leerPrecio, type CamposDeServicio, type DatosValidadosDeServicio } from '../esquemas';
import propios from '../paginas/servicios.module.css';

const MODALIDADES = [
  { valor: 'FIJO', titulo: 'Precio fijo', detalle: 'Cobrás exactamente ese importe.' },
  { valor: 'DESDE', titulo: 'Desde', detalle: 'Es un mínimo: el total puede ser mayor.' },
  { valor: 'A_CONVENIR', titulo: 'A convenir', detalle: 'No publicás un importe.' },
] as const;

const UNIDADES = [
  { valor: 'TRABAJO', etiqueta: 'Por trabajo' },
  { valor: 'HORA', etiqueta: 'Por hora' },
  { valor: 'DIA', etiqueta: 'Por día' },
  { valor: 'UNIDAD', etiqueta: 'Por unidad' },
  { valor: 'METRO_CUADRADO', etiqueta: 'Por metro cuadrado (m²)' },
  { valor: 'OTRA', etiqueta: 'Otra' },
] as const;

/**
 * Modalidad, importe, unidad y negociación, para publicar y para editar.
 *
 * `importeAnterior` es el de un servicio publicado antes de que existieran las modalidades: se
 * puede dejar como estaba o decir por fin qué significa.
 */
export default function CamposDePrecio({
  formulario,
  importeAnterior,
}: {
  formulario: UseFormReturn<CamposDeServicio, unknown, DatosValidadosDeServicio>;
  importeAnterior?: number;
}) {
  const {
    register,
    control,
    setValue,
    clearErrors,
    formState: { errors },
  } = formulario;
  const campos = useWatch({ control }) as CamposDeServicio;
  const modalidad = campos.modalidadPrecio;
  const llevaImporte = modalidad === 'FIJO' || modalidad === 'DESDE';
  const lectura = leerPrecio(campos);

  function alCambiarModalidad() {
    const elegida = formulario.getValues('modalidadPrecio');
    clearErrors(['modalidadPrecio', 'precioReferencia', 'unidadPrecio', 'unidadPersonalizada']);
    if (elegida === 'FIJO' || elegida === 'DESDE') {
      return;
    }
    // Nada de lo anterior aplica: no debe quedar escondido ni reaparecer al volver.
    setValue('precioReferencia', elegida === 'REFERENCIA' ? String(importeAnterior) : '');
    setValue('unidadPrecio', '');
    setValue('unidadPersonalizada', '');
    setValue('precioNegociable', false);
  }

  function alCambiarUnidad() {
    clearErrors(['unidadPrecio', 'unidadPersonalizada']);
    setValue('unidadPersonalizada', '');
  }

  return (
    <>
      <fieldset
        className={propios.grupoDeModalidad}
        aria-describedby={errors.modalidadPrecio ? 'error-modalidad-precio' : undefined}
      >
        <legend className={propios.etiquetaAsistente}>¿Cómo cobrás este servicio?</legend>
        {importeAnterior !== undefined && (
          <label className={propios.opcionDeModalidad}>
            <input
              type="radio"
              value="REFERENCIA"
              {...register('modalidadPrecio', { onChange: alCambiarModalidad })}
            />
            <span>
              <strong>Dejarlo como referencia</strong>
              <span className={propios.pistaAsistente}>
                Publicaste {importeVisible(importeAnterior)} sin decir si es un total, un mínimo o
                una tarifa. Elegí otra opción para aclararlo.
              </span>
            </span>
          </label>
        )}
        {MODALIDADES.map((opcion) => (
          <label key={opcion.valor} className={propios.opcionDeModalidad}>
            <input
              type="radio"
              value={opcion.valor}
              {...register('modalidadPrecio', { onChange: alCambiarModalidad })}
            />
            <span>
              <strong>{opcion.titulo}</strong>
              <span className={propios.pistaAsistente}>{opcion.detalle}</span>
            </span>
          </label>
        ))}
        {errors.modalidadPrecio && (
          <p className={propios.errorAsistente} id="error-modalidad-precio" role="alert">
            {errors.modalidadPrecio.message}
          </p>
        )}
      </fieldset>

      {llevaImporte && (
        <div className={propios.filaDeSelectores}>
          <div className={propios.campoAsistente}>
            <label className={propios.etiquetaAsistente} htmlFor="precio-servicio">
              {modalidad === 'DESDE' ? 'Importe mínimo en córdobas' : 'Importe en córdobas'}
            </label>
            <div className={propios.campoDePrecio}>
              <Entrada
                id="precio-servicio"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                icono={<span className={propios.prefijoMoneda}>C$</span>}
                mensajeDeError={errors.precioReferencia?.message}
                {...register('precioReferencia')}
              />
            </div>
          </div>

          <div className={propios.campoAsistente}>
            <label className={propios.etiquetaAsistente} htmlFor="unidad-precio">
              Unidad
            </label>
            <select
              id="unidad-precio"
              className={
                errors.unidadPrecio
                  ? `${propios.selectAsistente} ${propios.selectConError}`
                  : propios.selectAsistente
              }
              aria-invalid={errors.unidadPrecio !== undefined}
              aria-describedby={errors.unidadPrecio ? 'error-unidad-precio' : undefined}
              {...register('unidadPrecio', { onChange: alCambiarUnidad })}
            >
              <option value="">Elegí una unidad</option>
              {UNIDADES.map((unidad) => (
                <option key={unidad.valor} value={unidad.valor}>
                  {unidad.etiqueta}
                </option>
              ))}
            </select>
            {errors.unidadPrecio && (
              <p className={propios.errorAsistente} id="error-unidad-precio" role="alert">
                {errors.unidadPrecio.message}
              </p>
            )}
          </div>
        </div>
      )}

      {llevaImporte && campos.unidadPrecio === 'OTRA' && (
        <div className={propios.campoAsistente}>
          <label className={propios.etiquetaAsistente} htmlFor="unidad-personalizada">
            Nombre de la unidad
          </label>
          <Entrada
            id="unidad-personalizada"
            type="text"
            autoComplete="off"
            maxLength={MAXIMO_DE_UNIDAD}
            aria-describedby="pista-unidad-personalizada"
            mensajeDeError={errors.unidadPersonalizada?.message}
            {...register('unidadPersonalizada')}
          />
          <p className={propios.pistaAsistente} id="pista-unidad-personalizada">
            Sin «por» y en singular, como «persona» o «sesión». Hasta {MAXIMO_DE_UNIDAD} caracteres.
          </p>
        </div>
      )}

      {llevaImporte && (
        <label className={propios.opcionDeModalidad}>
          <input
            type="checkbox"
            aria-describedby="pista-precio-negociable"
            {...register('precioNegociable')}
          />
          <span>
            <strong>El precio es negociable</strong>
            <span className={propios.pistaAsistente} id="pista-precio-negociable">
              Es un aviso para quien te contrata. Si no lo marcás, se muestra «Precio no
              negociable».
            </span>
          </span>
        </label>
      )}

      {'precio' in lectura && (
        <div className={propios.vistaPreviaDePrecio}>
          <p className={propios.pistaAsistente}>Así se va a leer</p>
          <p className={propios.precio}>{precioVisible(lectura.precio)}</p>
          <p className={propios.pistaAsistente}>
            {[explicacionDelPrecio(lectura.precio), negociacionVisible(lectura.precio)]
              .filter(Boolean)
              .join(' ')}
          </p>
        </div>
      )}
    </>
  );
}
