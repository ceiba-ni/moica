import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useId, useRef, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';

import { ErrorDeApi } from '../../../comun/api';
import { Boton } from '../../../comun/componentes/ui';
import estilos from '../../../comun/estilos/formulario.module.css';
import { cambiaAlcance, cambiaHorario, cambiaPrecio, comoEstaAhora } from '../acuerdos';
import { esquemaDeCambio, type CamposDeCambio } from '../esquemas';
import propios from '../paginas/solicitudes.module.css';
import { horarioParaElCampo } from '../presentacion';
import type { Acuerdo, Ajuste, AjusteAProponer, CambioAProponer } from '../tipos';
import estilosDeAcuerdo from './acuerdo.module.css';
import CamposDeUnCambio from './CamposDeUnCambio';

/**
 * Qué cambiar del acuerdo y por qué.
 *
 * Una contraoferta parte de lo que propuso la otra persona, con su motivo. Si algo cambia mientras
 * se escribe, no se envía encima: primero hay que ver lo nuevo.
 */
export default function FormularioDeCambio({
  vigente,
  ajuste,
  idUsuario,
  contraparte,
  enCurso,
  ocupada,
  fallo,
  alEnviar,
  alRevisar,
  alCancelar,
}: {
  vigente: Acuerdo;
  /** El último cambio propuesto, espere o no respuesta. */
  ajuste: Ajuste | null;
  idUsuario: number | undefined;
  contraparte: string;
  enCurso: boolean;
  /** Hay una orden en curso sobre la solicitud, esta u otra. */
  ocupada: boolean;
  fallo: Error | null;
  alEnviar: (cambio: AjusteAProponer) => void;
  /** Ya vio lo que cambió mientras escribía: lo que falló antes dejó de valer. */
  alRevisar: () => void;
  alCancelar: () => void;
}) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const pendiente = ajuste?.estado === 'VIGENTE' ? ajuste : null;
  const [partida] = useState(pendiente);
  const actual = {
    acuerdo: vigente.numero,
    revision: ajuste?.revision ?? 0,
    pendiente: pendiente !== null,
  };
  const [visto, setVisto] = useState(actual);
  const cambio =
    visto.acuerdo !== actual.acuerdo ||
    visto.revision !== actual.revision ||
    visto.pendiente !== actual.pendiente;

  const formulario = useForm<CamposDeCambio, unknown, CambioAProponer>({
    resolver: zodResolver(esquemaDeCambio(vigente)),
    defaultValues: valoresIniciales(vigente, partida),
    // El foco va al primer campo con error de la pantalla, no al primero que se registró.
    shouldFocusError: false,
  });
  const { handleSubmit, setError, clearErrors, formState } = formulario;
  const { submitCount } = formState;

  useEffect(() => titulo.current?.focus(), []);
  useEffect(() => {
    if (submitCount > 0) {
      form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [submitCount]);
  useEffect(() => {
    if (fallo instanceof ErrorDeApi) {
      fallo.errores.forEach(({ campo, mensaje }) => {
        const propio = campo === 'fechaServicio' ? 'horario' : campo.replace(/^precio\./, '');
        if (esCampo(propio)) {
          setError(propio, { message: mensaje });
        }
      });
    }
  }, [fallo, setError]);

  function revisar() {
    alRevisar();
    setVisto(actual);
    titulo.current?.focus();
  }

  return (
    <FormProvider {...formulario}>
      <form
        className={estilosDeAcuerdo.formulario}
        aria-labelledby={`${id}-titulo`}
        ref={form}
        // «Es igual al acuerdo vigente» habla de todo el formulario: vale hasta que se toca algo.
        onChange={() => clearErrors('cambiaPrecio')}
        onSubmit={(evento) =>
          void handleSubmit((propuesta) => {
            if (!cambio && !ocupada) {
              alEnviar({
                ...propuesta,
                acuerdoVisto: visto.acuerdo,
                revisionVista: visto.revision,
              });
            }
          })(evento)
        }
        noValidate
      >
        <h3
          className={estilosDeAcuerdo.tituloDeCambio}
          id={`${id}-titulo`}
          ref={titulo}
          tabIndex={-1}
        >
          {tituloDe(partida, idUsuario)}
        </h3>
        <CamposDeUnCambio vigente={vigente} contraparte={contraparte} enCurso={enCurso} />

        {/* Junto al botón: arriba de un formulario largo, en un teléfono no se verían. */}
        {cambio ? (
          <div className={estilos.aviso} role="alert">
            <p>
              Algo cambió mientras escribías. {comoEstaAhora(vigente, pendiente)} Lo que escribiste
              sigue aquí.
            </p>
            <button className={estilos.enlaceDeTexto} type="button" onClick={revisar}>
              Ya lo revisé, quiero proponer igual
            </button>
          </div>
        ) : null}
        {!cambio && fallo !== null && !(fallo instanceof ErrorDeApi && fallo.errores.length > 0) ? (
          <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
            {fallo instanceof ErrorDeApi
              ? fallo.message
              : 'No pudimos enviar la propuesta. Lo que escribiste sigue aquí.'}
          </p>
        ) : null}
        <div className={propios.acciones}>
          <Boton className={propios.botonDeAccion} type="submit" disabled={ocupada || cambio}>
            {enCurso ? 'Enviando…' : 'Enviar la propuesta'}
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
    </FormProvider>
  );
}

function tituloDe(partida: Ajuste | null, idUsuario: number | undefined): string {
  if (partida === null) {
    return 'Proponer un cambio';
  }
  return partida.idAutor === idUsuario ? 'Corregir tu propuesta' : 'Proponer otra cosa';
}

function valoresIniciales(vigente: Acuerdo, partida: Ajuste | null): CamposDeCambio {
  const base = partida ?? vigente;
  return {
    cambiaPrecio: cambiaPrecio(vigente, base),
    cambiaHorario: cambiaHorario(vigente, base),
    cambiaAlcance: cambiaAlcance(vigente, base),
    importe: String(base.importe),
    unidadPrecio: base.unidadPrecio,
    unidadPersonalizada: base.unidadPersonalizada ?? '',
    cantidad: base.cantidad === null ? '' : String(base.cantidad),
    horario: horarioParaElCampo(base.fechaServicio),
    alcance: base.alcance,
    motivo: partida?.motivo ?? '',
  };
}

const CAMPOS = [
  'importe',
  'unidadPrecio',
  'unidadPersonalizada',
  'cantidad',
  'horario',
  'alcance',
  'motivo',
] as const satisfies ReadonlyArray<keyof CamposDeCambio>;

function esCampo(campo: string): campo is keyof CamposDeCambio {
  return (CAMPOS as readonly string[]).includes(campo);
}
