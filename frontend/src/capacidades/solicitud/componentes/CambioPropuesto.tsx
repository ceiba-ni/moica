import type { ReactNode } from 'react';

import {
  cambiaAlcance,
  cambiaHorario,
  cambiaPrecio,
  desgloseDe,
  diferenciaEnPalabras,
  montoDe,
} from '../acuerdos';
import { horarioVisible } from '../presentacion';
import type { Ajuste, CondicionesDeServicio } from '../tipos';
import estilos from './acuerdo.module.css';
import Sello from './Sello';

/** Lo que cambiaría frente a lo vigente. Lo que sigue igual se nombra, pero no se compara. */
export default function CambioPropuesto({
  cambio,
  vigente,
  esPropio,
  contraparte,
  children,
}: {
  cambio: Ajuste;
  vigente: CondicionesDeServicio;
  esPropio: boolean;
  contraparte: string;
  /** Lo que se puede hacer con él. */
  children: ReactNode;
}) {
  const precio = cambiaPrecio(vigente, cambio);
  const horario = cambiaHorario(vigente, cambio);
  const alcance = cambiaAlcance(vigente, cambio);

  return (
    <div className={estilos.cambio} role="group" aria-labelledby="titulo-cambio">
      <div className={estilos.cabecera}>
        <h3 className={estilos.tituloDeCambio} id="titulo-cambio">
          {esPropio ? 'Propusiste un cambio' : `${contraparte} propone un cambio`}
        </h3>
        <Sello tono={esPropio ? 'enEspera' : 'porResponder'}>
          {esPropio ? `Falta que responda ${contraparte}` : 'Te toca responder'}
        </Sello>
      </div>

      <div>
        <p className={estilos.etiqueta}>Por qué</p>
        <p className={estilos.motivo}>{cambio.motivo}</p>
      </div>

      <dl className={estilos.comparacion}>
        {precio ? (
          <Fila
            nombre={vigente.total === null && cambio.total === null ? 'Tarifa' : 'Total'}
            enDosColumnas
            antes={<Monto condiciones={vigente} />}
            despues={
              <Monto
                condiciones={cambio}
                diferencia={conMayuscula(diferenciaEnPalabras(vigente, cambio))}
              />
            }
          />
        ) : null}
        {horario ? (
          <Fila
            nombre="Horario"
            antes={horarioVisible(vigente.fechaServicio)}
            despues={<strong>{horarioVisible(cambio.fechaServicio)}</strong>}
          />
        ) : null}
        {alcance ? (
          <Fila
            nombre="Qué incluye"
            antes={<Frases texto={vigente.alcance} contra={cambio.alcance} />}
            despues={<Frases texto={cambio.alcance} contra={vigente.alcance} />}
          />
        ) : null}
      </dl>

      <p className={estilos.suave}>
        {loQueSigueIgual([
          precio ? null : `el precio (${montoDe(vigente)})`,
          horario ? null : 'el horario',
          alcance ? null : 'qué incluye',
        ])}
        {esPropio ? `Hasta que ${contraparte} lo acepte` : 'Hasta que lo aceptés'}, vale el acuerdo
        de {montoDe(vigente)}.
      </p>
      {children}
    </div>
  );
}

function Fila({
  nombre,
  antes,
  despues,
  enDosColumnas = false,
}: {
  nombre: string;
  antes: ReactNode;
  despues: ReactNode;
  /** También en un teléfono: dos importes caben uno al lado del otro. */
  enDosColumnas?: boolean;
}) {
  return (
    <div className={estilos.fila}>
      <dt>{nombre}</dt>
      <dd className={`${estilos.par} ${enDosColumnas ? estilos.parDeMontos : ''}`}>
        <div className={estilos.pieza}>
          <span className={estilos.etiqueta}>Vigente</span>
          {antes}
        </div>
        <div className={`${estilos.pieza} ${estilos.propuesto}`}>
          <span className={estilos.etiqueta}>Propuesto</span>
          {despues}
        </div>
      </dd>
    </div>
  );
}

function Monto({
  condiciones,
  diferencia,
}: {
  condiciones: CondicionesDeServicio;
  diferencia?: string;
}) {
  return (
    <>
      <strong className={estilos.montoComparado}>{montoDe(condiciones)}</strong>
      <span className={estilos.suave}>{desgloseDe(condiciones)}</span>
      {diferencia !== undefined ? <span className={estilos.diferencia}>{diferencia}</span> : null}
    </>
  );
}

/** Marca las frases que no están en el otro texto: dos párrafos casi iguales no se comparan a ojo. */
function Frases({ texto, contra }: { texto: string; contra: string }) {
  const otras = new Set(enFrases(contra).map(({ frase }) => frase));
  return (
    <span className={estilos.texto}>
      {enFrases(texto).map(({ frase, separador }, indice) => (
        <span key={indice}>
          {otras.has(frase) ? frase : <mark className={estilos.distinta}>{frase}</mark>}
          {separador}
        </span>
      ))}
    </span>
  );
}

/**
 * Corta después de un punto o en cada renglón, y conserva lo que separa: una lista sigue en lista.
 *
 * Sin búsqueda hacia atrás en la expresión: un Safari anterior a 16.4 no la entiende y no cargaría
 * nada de la aplicación, ni siquiera la comprobación de un código.
 */
function enFrases(texto: string): Array<{ frase: string; separador: string }> {
  const trozos = texto.trim().match(/[^\n]+?(?:[.!?](?=\s)|(?=\n)|$)\s*/g) ?? [];
  return trozos.map((trozo) => {
    const frase = trozo.trimEnd();
    return { frase, separador: trozo.slice(frase.length) };
  });
}

function loQueSigueIgual(partes: Array<string | null>): string {
  const iguales = partes.filter((parte) => parte !== null);
  if (iguales.length === 0) {
    return '';
  }
  return `${iguales.length > 1 ? 'Siguen' : 'Sigue'} igual ${iguales.join(' y ')}. `;
}

function conMayuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
