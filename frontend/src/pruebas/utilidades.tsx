import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, type InitialEntry } from 'react-router';
import { vi } from 'vitest';

import { crearClienteDeConsultas } from '../capacidades/auth';

/**
 * Monta un componente con los proveedores que necesita la aplicación real.
 *
 * El cliente es el mismo que arma la aplicación —con su regla de «un 401 autenticado termina la
 * sesión»— para que las pruebas no comprueben una configuración que no existe fuera de ellas. Solo
 * cambia el número de reintentos: cada prueba estrena el suyo para que ninguna vea la caché de
 * otra, y un fallo debe verse a la primera.
 *
 * Devuelve también el cliente, porque hay reglas que se comprueban mirando la caché: que el secreto
 * del segundo factor no sobreviva a la pantalla que lo mostró, o que al terminar una sesión no
 * quede en memoria nada de la cuenta anterior.
 */
export function renderizarConProveedores(ui: ReactElement, rutaInicial: InitialEntry = '/') {
  const cliente = crearClienteDeConsultas();
  cliente.setDefaultOptions({
    queries: { retry: false, refetchOnWindowFocus: false },
    mutations: { retry: false },
  });

  return {
    ...render(
      <MemoryRouter initialEntries={[rutaInicial]}>
        <QueryClientProvider client={cliente}>{ui}</QueryClientProvider>
      </MemoryRouter>
    ),
    cliente,
  };
}

/** Si alguien lo está viendo: existe y ningún contenedor lo oculta. */
export function aLaVista(elemento: Element | null): boolean {
  return elemento !== null && getComputedStyle(elemento).visibility !== 'hidden';
}

/**
 * Anota si `privado` se puede ver, enfocar o alcanzar cada vez que se pregunta quién está: al salir
 * la petición, al devolver el control y en el primer cuadro que se pinta después.
 */
export function seguirLaPregunta(privado: HTMLElement) {
  const muestras: { cuando: string; expuesto: string[] }[] = [];
  const anotar = (cuando: string) => {
    const expuesto = privado.isConnected
      ? [
          aLaVista(privado) ? 'a la vista' : '',
          document.activeElement === privado ? 'con foco' : '',
          privado.closest('[inert]') === null ? 'alcanzable' : '',
        ]
      : [];
    muestras.push({ cuando, expuesto: expuesto.filter(Boolean) });
  };
  const pedir = window.fetch;
  vi.stubGlobal('fetch', (...peticion: Parameters<typeof fetch>) => {
    if (peticion[0] !== '/api/auth/sesion') return pedir(...peticion);
    anotar('al pedir');
    const respuesta = pedir(...peticion);
    anotar('al retornar');
    requestAnimationFrame(() => anotar('primer cuadro'));
    return respuesta;
  });
  return { muestras, anotar };
}

/** Lo que se espera de {@link seguirLaPregunta} si nada privado quedó expuesto ni un instante. */
export const SIN_EXPONER_NADA = ['al pedir', 'al retornar', 'primer cuadro'].map((cuando) => ({
  cuando,
  expuesto: [],
}));
