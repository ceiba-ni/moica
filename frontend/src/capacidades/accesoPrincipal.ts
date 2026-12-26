import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

import type { AccesoDiferible } from '../comun/componentes/ui';
import { CLAVE_DE_SESION } from './auth/cacheDeSesion';
import { useSesionActual } from './auth/hooks/useSesionActual';
import { RUTA_REGISTRO, RUTA_VERIFICACION_SEGUNDO_FACTOR } from './auth/rutas';
import type { SesionActual } from './auth/tipos';
import { RUTA_EXPLORAR } from './busqueda/rutas';
import { RUTA_PANEL } from './panel/rutas';
import { claveDePerfil, usePerfilPrestador } from './prestador/hooks/usePerfilPrestador';

/** A dónde lleva el acceso principal en cada estado de quien usa Moica. */
const ACCESOS = {
  'sin-sesion': { texto: 'Creá tu cuenta', destino: RUTA_REGISTRO },
  'segundo-factor': {
    texto: 'Verificar segundo factor',
    destino: RUTA_VERIFICACION_SEGUNDO_FACTOR,
  },
  cliente: { texto: 'Explorar servicios', destino: RUTA_EXPLORAR },
  prestador: { texto: 'Ir a mi panel', destino: RUTA_PANEL },
} as const;

function confirmada(consulta: { data: unknown; isFetching: boolean; isError: boolean }) {
  return consulta.data !== undefined && !consulta.isFetching && !consulta.isError;
}

export type EstadoDeAcceso = keyof typeof ACCESOS;

const destinoPrincipal = (estado: EstadoDeAcceso): string => ACCESOS[estado].destino;

function segun(
  sesion: SesionActual | null | undefined,
  perfil: unknown
): EstadoDeAcceso | undefined {
  if (sesion === undefined) return undefined;
  if (sesion === null) return 'sin-sesion';
  if (sesion.sesion.pendienteDeSegundoFactor) return 'segundo-factor';
  if (perfil === undefined) return undefined;
  return perfil === null ? 'cliente' : 'prestador';
}

/**
 * El acceso principal según la sesión y el perfil de prestador efectivos.
 *
 * `estado` solo existe cuando ambos están confirmados. Lo que React Query conserva mientras
 * revalida o tras fallar es lo último que se supo, no una identidad ni un perfil confirmados, y no
 * decide ningún destino. `mostrado` añade lo último sabido mientras se revalida **sin fallo**, solo
 * para que `control` no desaparezca de debajo del puntero.
 *
 * Un gesto sobre `control` pendiente se guarda y se resuelve con el destino confirmado. Se descarta
 * si cambia la cuenta, se pierde la sesión, falla la consulta, se desmonta la pantalla, cambia la
 * ruta o la persona hace otra cosa.
 *
 * `destinoDe` tiene que ser una función estable.
 */
export function useAccesoPrincipal(
  destinoDe: (estado: EstadoDeAcceso) => string | undefined = destinoPrincipal
) {
  const sesion = useSesionActual();
  const completa = sesion.data?.sesion.pendienteDeSegundoFactor === false;
  const perfil = usePerfilPrestador({ enabled: completa });
  const sesionConfirmada = confirmada(sesion);

  const ultimo = segun(sesion.data, perfil.data);
  const estado = sesionConfirmada && (!completa || confirmada(perfil)) ? ultimo : undefined;

  const enVuelo = sesion.isFetching || (completa && perfil.isFetching);
  const fallida = sesion.isError || (completa && perfil.isError);
  const mostrado = estado ?? (enVuelo && !fallida ? ultimo : undefined);
  const pendiente = estado === undefined && mostrado !== undefined;

  const cliente = useQueryClient();
  const navegar = useNavigate();
  const { key: lugar } = useLocation();
  const usuario = sesion.data?.usuario.idUsuario;
  const gesto = useRef<{ usuario: number | undefined; desde: EstadoDeAcceso } | null>(null);
  const [gestos, setGestos] = useState(0);

  // Otra ruta, otra pulsación u otra tecla: lo que se quiso antes ya no vale.
  useEffect(() => {
    gesto.current = null;
  }, [lugar]);
  useEffect(() => {
    const descartar = () => {
      gesto.current = null;
    };
    document.addEventListener('pointerdown', descartar, true);
    document.addEventListener('keydown', descartar, true);
    return () => {
      document.removeEventListener('pointerdown', descartar, true);
      document.removeEventListener('keydown', descartar, true);
    };
  }, []);

  useEffect(() => {
    const intencion = gesto.current;
    if (intencion === null || pendiente) return;
    gesto.current = null;

    const destino = estado && destinoDe(estado);
    const exigeSegundoFactorNuevo =
      estado === 'segundo-factor' && intencion.desde !== 'segundo-factor';
    if (destino && intencion.usuario === usuario && !exigeSegundoFactorNuevo) {
      void navegar(destino);
    }
  }, [gestos, estado, pendiente, usuario, destinoDe, navegar]);

  const destino = mostrado && destinoDe(mostrado);
  const control: AccesoDiferible | undefined =
    mostrado && destino
      ? {
          destino,
          pendiente,
          alActivar: () => {
            // El estado vivo, no el pintado: la revalidación pudo empezar después del render.
            const revalidando =
              cliente.isFetching({ queryKey: CLAVE_DE_SESION, exact: true }) +
              cliente.isFetching({ queryKey: claveDePerfil(usuario), exact: true });
            if (!pendiente && revalidando === 0) return false;
            gesto.current = { usuario, desde: mostrado };
            setGestos((anteriores) => anteriores + 1);
            return true;
          },
        }
      : undefined;

  const consulta = sesionConfirmada ? perfil : sesion;

  return {
    estado,
    mostrado,
    enlace: mostrado && ACCESOS[mostrado],
    control,
    fallo: estado === undefined && consulta.isError && !consulta.isFetching,
    reintentar: () => void consulta.refetch(),
  };
}
