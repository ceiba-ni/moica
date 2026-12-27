import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { Boton } from '../../../comun/componentes/ui';
import { claseDeEntrada } from '../../../comun/estilos/estilosDeFormulario';
import estilos from '../../../comun/estilos/formulario.module.css';
import { esquemaDeCancelacion, type CamposDeCancelacion } from '../esquemas';
import propios from '../paginas/solicitudes.module.css';

/** Cerrar sin que el servicio se haya hecho. El motivo es obligatorio y lo lee la otra persona. */
export default function CancelacionConMotivo({
  cambioPerdido,
  enCurso,
  alConfirmar,
  alCancelar,
}: {
  /** El cambio sin responder que también se pierde, si hay uno. */
  cambioPerdido: string | null;
  enCurso: boolean;
  alConfirmar: (motivo: string) => void;
  alCancelar: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CamposDeCancelacion>({
    resolver: zodResolver(esquemaDeCancelacion),
    defaultValues: { motivo: '' },
  });

  return (
    <form
      className={estilos.formulario}
      onSubmit={(evento) => void handleSubmit((campos) => alConfirmar(campos.motivo))(evento)}
      noValidate
    >
      <p>
        <strong>¿Cancelar este servicio contratado?</strong>
      </p>
      <p className={propios.avisoDeConfirmacion}>
        Debes indicar el motivo.{' '}
        {cambioPerdido === null ? '' : `También se descarta ${cambioPerdido}. `}
        Esta acción no se puede deshacer.
      </p>
      <div className={estilos.campo}>
        <label className={estilos.etiqueta} htmlFor="motivo-cancelacion">
          Motivo
        </label>
        <textarea
          className={claseDeEntrada(errors.motivo !== undefined)}
          id="motivo-cancelacion"
          rows={3}
          disabled={enCurso}
          aria-invalid={errors.motivo !== undefined}
          aria-describedby={errors.motivo === undefined ? undefined : 'error-motivo-cancelacion'}
          {...register('motivo')}
        />
        {errors.motivo !== undefined && (
          <p className={estilos.error} id="error-motivo-cancelacion" role="alert">
            {errors.motivo.message}
          </p>
        )}
      </div>
      <div className={propios.acciones}>
        <Boton className={propios.botonDeAccion} type="submit" disabled={enCurso}>
          {enCurso ? 'Cancelando…' : 'Confirmar cancelación'}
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
