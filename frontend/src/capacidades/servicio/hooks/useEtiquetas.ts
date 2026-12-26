import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import {
  claveDeEtiqueta,
  grupoDeEtiqueta,
  limpiarEtiqueta,
  MAXIMO_DE_CARACTERES,
  MAXIMO_DE_ETIQUETAS,
  unaPorGrupo,
} from '../../../comun/etiquetas';
import { listarEquivalenciasDeEtiquetas, sugerirEtiquetas } from '../api';
import type { EtiquetaPropia } from '../tipos';

const ESPERA_AL_ESCRIBIR = 250;
const MINIMO_PARA_SUGERIR = 2;
const SIN_ETIQUETAS: EtiquetaPropia[] = [];
/** Lo más que lee el servidor antes de unir las equivalentes. */
const MAXIMO_SIN_UNIR = 20;

export const CLAVE_DE_SUGERENCIAS = ['catalogo', 'etiquetas', 'sugerencias'] as const;

/**
 * Las etiquetas que se están editando y el texto que todavía no se agregó.
 *
 * Mientras la persona no cambie la lista se muestra la guardada, y `cambiadas` queda sin definir:
 * así el formulario no envía el campo y guardar otra cosa nunca toca las etiquetas.
 *
 * Sin las equivalencias no se sabe cuántas etiquetas distintas hay: pasar de cinco se permite y
 * decide el servidor. Cuando llegan, las que cuentan como la misma se unen aquí también.
 */
export function useEtiquetas(guardadas: EtiquetaPropia[] = SIN_ETIQUETAS) {
  const [editadas, setEditadas] = useState<string[] | null>(null);
  const [borrador, setBorrador] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [anuncio, setAnuncio] = useState('');
  const { data: conocidas } = useQuery({
    queryKey: ['catalogo', 'etiquetas', 'equivalencias'],
    queryFn: listarEquivalenciasDeEtiquetas,
    staleTime: Infinity,
    retry: false,
  });
  const equivalencias = conocidas ?? {};

  const textosGuardados = guardadas.map((etiqueta) => etiqueta.texto);
  const lista = editadas === null ? textosGuardados : unaPorGrupo(editadas, equivalencias);
  const huboCambio = editadas !== null && !sonIguales(lista, textosGuardados);
  const contada = (texto: string) => {
    const grupo = grupoDeEtiqueta(texto, equivalencias);
    return lista.find((otra) => grupoDeEtiqueta(otra, equivalencias) === grupo);
  };
  const avisos = (editadas ?? [])
    .filter((texto) => !lista.includes(texto))
    .map((texto) => `«${texto}» cuenta como «${contada(texto)}»: queda una sola.`);
  const sobran = lista.length - MAXIMO_DE_ETIQUETAS;
  if (sobran > 0) {
    avisos.push(
      conocidas === undefined
        ? 'Podés guardar hasta cinco etiquetas distintas: al guardar se unen las equivalentes.'
        : `Tenés ${lista.length} etiquetas distintas: quitá ${sobran} para poder guardar.`
    );
  }

  function agregar(escrita: string): boolean {
    const texto = limpiarEtiqueta(escrita);
    if (texto === '') {
      return false;
    }
    const repetida = contada(texto);
    if (repetida !== undefined) {
      setError(
        repetida === texto
          ? `Ya agregaste «${repetida}».`
          : `Ya agregaste «${repetida}», que cuenta como la misma etiqueta.`
      );
      return false;
    }
    if (lista.length >= (conocidas === undefined ? MAXIMO_SIN_UNIR : MAXIMO_DE_ETIQUETAS)) {
      setError(
        conocidas === undefined
          ? 'Ya agregaste demasiadas etiquetas: quitá alguna para agregar otra.'
          : 'Ya tenés cinco etiquetas: quitá una para agregar otra.'
      );
      return false;
    }
    if ([...texto].length > MAXIMO_DE_CARACTERES) {
      setError(`Usá hasta ${MAXIMO_DE_CARACTERES} caracteres por etiqueta.`);
      return false;
    }
    setEditadas([...lista, texto]);
    setBorrador('');
    setError(undefined);
    setAnuncio(`Etiqueta «${texto}» agregada.`);
    return true;
  }

  function quitar(posicion: number) {
    const texto = lista[posicion];
    setEditadas(lista.filter((_, indice) => indice !== posicion));
    setError(undefined);
    setAnuncio(`Etiqueta «${texto}» quitada.`);
  }

  function escribir(texto: string) {
    setBorrador(texto);
    setError(undefined);
  }

  return {
    guardadas,
    lista,
    borrador,
    error,
    anuncio,
    /** Lo que cambió o cambiará al unir equivalentes. */
    avisos,
    /** No cabe otra. Sin equivalencias no se puede afirmar. */
    completa: conocidas !== undefined && lista.length >= MAXIMO_DE_ETIQUETAS,
    /** Si agregar ese texto no sumaría una etiqueta distinta. */
    yaCuenta: (texto: string) => contada(texto) !== undefined,
    /** Lo que hay que enviar, o `undefined` si la persona no cambió la lista. */
    cambiadas: huboCambio ? lista : undefined,
    agregar,
    quitar,
    escribir,
    rechazar: setError,
    /** Vuelve a mostrar lo guardado, salvo que se haya editado después de enviarlo. */
    aceptar: (enviadas: string[]) =>
      setEditadas((actuales) =>
        actuales !== null && sonIguales(unaPorGrupo(actuales, equivalencias), enviadas)
          ? null
          : actuales
      ),
  };
}

function sonIguales(una: string[], otra: string[]): boolean {
  return una.length === otra.length && una.every((texto, posicion) => texto === otra[posicion]);
}

export type EdicionDeEtiquetas = ReturnType<typeof useEtiquetas>;

/**
 * Nombres para completar lo escrito. Espera a que la persona haga una pausa.
 *
 * Cada consulta pregunta de nuevo y nada se conserva: un término puede haber dejado de ser público
 * hace un segundo. Mientras se espera, o si falla, no se muestra la respuesta anterior.
 *
 * Un fallo se queda en silencio a propósito: la etiqueta se puede escribir igual.
 */
export function useSugerenciasDeEtiquetas(borrador: string, activas: boolean): string[] {
  const clave = claveDeEtiqueta(limpiarEtiqueta(borrador));
  const [enPausa, setEnPausa] = useState(clave);

  useEffect(() => {
    const espera = setTimeout(() => setEnPausa(clave), ESPERA_AL_ESCRIBIR);
    return () => clearTimeout(espera);
  }, [clave]);

  // Las de un texto anterior no sirven para el actual.
  const consultar = activas && clave === enPausa && clave.length >= MINIMO_PARA_SUGERIR;
  const { data, isSuccess, isFetching } = useQuery({
    queryKey: [...CLAVE_DE_SUGERENCIAS, enPausa],
    queryFn: () => sugerirEtiquetas(enPausa),
    enabled: consultar,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  return consultar && isSuccess && !isFetching ? data : [];
}
