import { useEffect, useRef, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';

import logo from '../../../assets/logos/moica-horizontal.png';
import { Boton, IconoCheckCirculo, IconoX } from '../../../comun/componentes/ui';
import formulario from '../../../comun/estilos/formulario.module.css';
import { momentoDelAcuerdo } from '../../solicitud/presentacion';
import ComparacionConLaCopia from '../componentes/ComparacionConLaCopia';
import FormularioDeCodigo from '../componentes/FormularioDeCodigo';
import { useComprobacion } from '../hooks/useComprobacion';
import type { CodigoReconocido } from '../tipos';
import estilos from './comprobacion.module.css';

/**
 * Lo que abre el QR de una constancia, tenga o no cuenta quien la recibió.
 *
 * Dice si Moica emitió ese código y qué no prueba. Lo acordado solo lo ven sus dos partes.
 */
export default function ComprobacionDeConstancia() {
  const { codigo } = useParams();

  return (
    <main className={estilos.pantalla}>
      <Link to="/" aria-label="Moica, ir al inicio">
        <img className={estilos.logo} src={logo} alt="" />
      </Link>
      <div className={estilos.hoja}>
        {codigo === undefined ? <PedirElCodigo /> : <Resultado key={codigo} codigo={codigo} />}
      </div>
    </main>
  );
}

function PedirElCodigo() {
  return (
    <>
      <div>
        <h1 className={estilos.titulo}>Comprobar una constancia</h1>
        <p className={estilos.suave}>El código está debajo del QR y empieza con MOI.</p>
      </div>
      <FormularioDeCodigo />
    </>
  );
}

function Resultado({ codigo }: { codigo: string }) {
  const comprobacion = useComprobacion(codigo);

  if (comprobacion.isPending) {
    return (
      <p className={estilos.suave} role="status">
        Comprobando el código…
      </p>
    );
  }
  if (comprobacion.data === undefined) {
    return (
      <>
        <p className={`${formulario.aviso} ${formulario.avisoDeError}`} role="alert">
          No pudimos comprobar el código. {comprobacion.error?.message}
        </p>
        <Boton
          variante="secundario"
          disabled={comprobacion.isFetching}
          onClick={() => void comprobacion.refetch()}
        >
          Reintentar
        </Boton>
      </>
    );
  }
  return comprobacion.data === null ? (
    <Desconocido codigo={codigo} />
  ) : (
    <Reconocido reconocido={comprobacion.data} />
  );
}

function Desconocido({ codigo }: { codigo: string }) {
  return (
    <>
      <Veredicto titulo="No encontramos ese código" detalle={codigo} reconocido={false} />
      <p>
        Moica no emitió ninguna constancia con ese código. Revisá que esté completo y bien escrito,
        o escaneá de nuevo el QR.
      </p>
      <FormularioDeCodigo inicial={codigo} />
    </>
  );
}

function Reconocido({ reconocido }: { reconocido: CodigoReconocido }) {
  return (
    <>
      <Veredicto
        titulo="El código es auténtico"
        detalle="Moica emitió una constancia con este código."
        reconocido
      />
      <dl className={estilos.datos}>
        <div>
          <dt>Código</dt>
          <dd className={estilos.codigo}>{reconocido.codigo}</dd>
        </div>
        <div>
          <dt>Constancia emitida el</dt>
          <dd>{momentoDelAcuerdo(reconocido.fechaEmision)}</dd>
        </div>
        <div>
          <dt>Acuerdo registrado el</dt>
          <dd>{momentoDelAcuerdo(reconocido.fechaAcuerdo)}</dd>
        </div>
        <div>
          <dt>¿Es el acuerdo más reciente?</dt>
          <dd>
            {reconocido.hayUnoPosterior
              ? 'No. Después de esta constancia se aceptó otro acuerdo.'
              : 'Sí. No hay un acuerdo posterior.'}
          </dd>
        </div>
      </dl>
      <p className={estilos.suave}>
        Cada descarga lleva su propio código. Este es el de la que se emitió en esa fecha: el estado
        del servicio pudo cambiar después.
      </p>
      <ComparacionConLaCopia reconocido={reconocido} />
      <p className={estilos.suave}>
        La constancia no es una factura. Moica no verifica el pago ni que el servicio se haya hecho.
      </p>
    </>
  );
}

function Veredicto({
  titulo,
  detalle,
  reconocido,
}: {
  titulo: string;
  detalle: ReactNode;
  reconocido: boolean;
}) {
  const encabezado = useRef<HTMLHeadingElement>(null);
  // El resultado reemplaza a lo que tenía el foco: sin esto, un lector de pantalla no lo anuncia.
  useEffect(() => encabezado.current?.focus(), []);

  return (
    <div className={`${estilos.veredicto} ${reconocido ? '' : estilos.desconocido}`}>
      {reconocido ? <IconoCheckCirculo /> : <IconoX />}
      <div>
        <h1 className={estilos.titulo} ref={encabezado} tabIndex={-1}>
          {titulo}
        </h1>
        <p className={estilos.suave}>{detalle}</p>
      </div>
    </div>
  );
}
