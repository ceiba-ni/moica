import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import {
  claveDeEtiqueta,
  grupoDeEtiqueta,
  limpiarEtiqueta,
  MAXIMO_DE_CARACTERES,
  MAXIMO_DE_ETIQUETAS,
} from '../../../comun/etiquetas';
import { listarEquivalenciasDeEtiquetas, sugerirEtiquetas } from '../api';
import type { EtiquetaPropia } from '../tipos';

const ESPERA_AL_ESCRIBIR = 250;
const MINIMO_PARA_SUGERIR = 2;
const SIN_ETIQUETAS: EtiquetaPropia[] = [];

/**
 * Las etiquetas que se están editando y el texto que todavía no se agregó.
 *
 * Mientras la persona no cambie la lista se muestra la guardada, y `cambiadas` queda sin definir:
 * así el formulario no envía el campo y guardar otra cosa nunca toca las etiquetas.
 */
export function useEtiquetas(guardadas: EtiquetaPropia[] = SIN_ETIQUETAS) {
  const [editadas, setEditadas] = useState<string[] | null>(null);
  const [borrador, setBorrador] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [anuncio, setAnuncio] = useState('');
  // Si no se pueden cargar, el servidor une las equivalentes al guardar.
  const equivalencias =
    useQuery({
      queryKey: ['catalogo', 'etiquetas', 'equivalencias'],
      queryFn: listarEquivalenciasDeEtiquetas,
      staleTime: Infinity,
      retry: false,
    }).data ?? {};

  const textosGuardados = guardadas.map((etiqueta) => etiqueta.texto);
  const lista = editadas ?? textosGuardados;
  const huboCambio =
    editadas !== null &&
    (editadas.length !== textosGuardados.length ||
      editadas.some((texto, posicion) => texto !== textosGuardados[posicion]));

  function agregar(escrita: string): boolean {
    const texto = limpiarEtiqueta(escrita);
    if (texto === '') {
      return false;
    }
    const grupo = grupoDeEtiqueta(texto, equivalencias);
    const repetida = lista.find((otra) => grupoDeEtiqueta(otra, equivalencias) === grupo);
    if (repetida !== undefined) {
      setError(
        repetida === texto
          ? `Ya agregaste «${repetida}».`
          : `Ya agregaste «${repetida}», que cuenta como la misma etiqueta.`
      );
      return false;
    }
    if (lista.length >= MAXIMO_DE_ETIQUETAS) {
      setError('Ya tenés cinco etiquetas: quitá una para agregar otra.');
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
    /** Lo que hay que enviar, o `undefined` si la persona no cambió la lista. */
    cambiadas: huboCambio ? lista : undefined,
    agregar,
    quitar,
    escribir,
    rechazar: setError,
    /** Vuelve a mostrar lo guardado, salvo que se haya editado después de enviarlo. */
    aceptar: (enviadas: string[]) =>
      setEditadas((actuales) => (actuales === enviadas ? null : actuales)),
  };
}

export type EdicionDeEtiquetas = ReturnType<typeof useEtiquetas>;

/**
 * Nombres para completar lo escrito. Espera a que la persona haga una pausa.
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

  const sugerencias = useQuery({
    queryKey: ['catalogo', 'etiquetas', 'sugerencias', enPausa],
    queryFn: () => sugerirEtiquetas(enPausa),
    enabled: activas && enPausa.length >= MINIMO_PARA_SUGERIR,
    staleTime: 60_000,
    retry: false,
  });
  // Las de un texto anterior no sirven para el actual.
  return activas && clave === enPausa ? (sugerencias.data ?? []) : [];
}
