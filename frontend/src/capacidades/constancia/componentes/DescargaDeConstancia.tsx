import { Boton, IconoDescarga } from '../../../comun/componentes/ui';
import estilos from '../../../comun/estilos/formulario.module.css';
import { useDescargaDeConstancia } from '../hooks/useDescargaDeConstancia';
import propios from './constancia.module.css';

/** Descarga la constancia del acuerdo que rige en ese momento. */
export default function DescargaDeConstancia({
  idSolicitud,
  className,
}: {
  idSolicitud: number;
  className?: string;
}) {
  const descarga = useDescargaDeConstancia(idSolicitud);

  return (
    <>
      {/* `aria-disabled` y no `disabled`: el foco sigue acá mientras se prepara. */}
      <Boton
        className={className}
        variante="secundario"
        type="button"
        aria-disabled={descarga.isPending}
        onClick={() => {
          if (!descarga.isPending) descarga.mutate();
        }}
      >
        <IconoDescarga />
        {descarga.isPending ? 'Preparando la constancia…' : 'Descargar constancia'}
      </Boton>
      {descarga.isError ? (
        <p className={`${estilos.aviso} ${estilos.avisoDeError} ${propios.fallo}`} role="alert">
          {descarga.error.message}
        </p>
      ) : null}
    </>
  );
}
