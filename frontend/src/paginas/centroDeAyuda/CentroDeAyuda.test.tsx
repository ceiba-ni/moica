import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../App';
import { cuerpoDeError, instalarApiFalsa } from '../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../pruebas/utilidades';
import CentroDeAyuda from './CentroDeAyuda';
import { ContactoDeAyuda } from './ContactoDeAyuda';
import { correoPublicoDeAyuda } from './correoDeAyuda';

describe('página Centro de ayuda', () => {
  beforeEach(() => {
    const api = instalarApiFalsa();
    api.responder('GET /api/auth/sesion', {
      estado: 401,
      cuerpo: cuerpoDeError(401, 'NO_AUTENTICADO', 'Tu sesión no está activa.'),
    });
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('abre directo por su ruta y prioriza las cuatro preguntas más buscadas', () => {
    renderizarConProveedores(<App />, '/centro-de-ayuda');

    expect(screen.getByRole('heading', { level: 1, name: 'Centro de ayuda' })).toBeVisible();
    const primeras = screen.getByRole('region', { name: 'Las más consultadas' });
    for (const pregunta of [
      '¿Por qué no aparece mi servicio?',
      '¿Cuándo puedo escribirle al prestador?',
      '¿Cómo cancelo una solicitud?',
      '¿Cuándo puedo calificar?',
    ]) {
      expect(within(primeras).getByText(pregunta)).toBeVisible();
    }
  });

  it('despliega y pliega cada pregunta', async () => {
    const persona = userEvent.setup();
    renderizarConProveedores(<App />, '/centro-de-ayuda');

    const resumen = screen.getByText('¿Cuándo puedo calificar?');
    const detalle = resumen.closest('details');
    expect(detalle).not.toHaveAttribute('open');

    // jsdom no activa un `details` con Enter; el teclado real se comprueba en Playwright.
    await persona.click(resumen);
    expect(detalle).toHaveAttribute('open');
    expect(within(detalle as HTMLElement).getByText(/Siguiente paso/)).toBeVisible();
    expect(
      within(detalle as HTMLElement).getByRole('link', { name: 'Mis solicitudes' })
    ).toHaveAttribute('href', '/solicitudes');

    await persona.click(resumen);
    expect(detalle).not.toHaveAttribute('open');
  });

  it('no presenta solo dos salidas de una solicitud pendiente', () => {
    renderizarConProveedores(<App />, '/centro-de-ayuda');

    const texto = document.body.textContent ?? '';
    expect(texto).toContain('La solicitud no vence por tiempo');
    expect(texto).toContain('podés cancelarla sin dar motivo');
    expect(texto).not.toContain('hasta que el prestador responda o tú la canceles');
    expect(texto).not.toContain('o tú la cancelas estando pendiente');
  });

  it('explica qué hace la revocación de la básica con las solicitudes', () => {
    renderizarConProveedores(<App />, '/centro-de-ayuda');

    const texto = screen.getByRole('main').textContent;
    expect(texto).toContain('Moica cancela las solicitudes pendientes que había recibido');
    expect(texto).toContain('Las aceptadas siguen su curso');
    expect(texto).toContain('Revocar solo la verificación profesional no cancela ninguna');
    expect(texto).toContain('recuperar la básica no reabre las canceladas');
  });

  it('explica cómo se cambia un acuerdo y qué prueba su constancia', () => {
    renderizarConProveedores(<App />, '/centro-de-ayuda');

    const grupo = screen.getByRole('region', { name: 'Después de contratar' });
    expect(grupo).toHaveTextContent('Hasta que lo acepte sigue valiendo lo último que acordaron');
    expect(grupo).toHaveTextContent('No es una factura ni un comprobante de pago');
    expect(grupo).toHaveTextContent('ni prueba que nadie haya cambiado la copia');
    expect(
      within(grupo).getByRole('link', { name: 'Comprobar una constancia', hidden: true })
    ).toHaveAttribute('href', '/verificar');
  });

  it('cada respuesta termina en un siguiente paso con enlace', () => {
    renderizarConProveedores(<App />, '/centro-de-ayuda');

    for (const detalle of screen.getByRole('main').querySelectorAll('details')) {
      expect(within(detalle).getByText(/Siguiente paso/)).toBeInTheDocument();
      expect(within(detalle).getAllByRole('link', { hidden: true }).length).toBeGreaterThan(0);
    }
  });

  it('se abre desde el pie de la portada', async () => {
    const persona = userEvent.setup();
    renderizarConProveedores(<App />);

    await persona.click(screen.getByRole('link', { name: 'Centro de ayuda' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Centro de ayuda' })).toBeVisible();
  });

  it('sin correo configurado no muestra ningún contacto', () => {
    renderizarConProveedores(<App />, '/centro-de-ayuda');

    expect(screen.queryByText(/No encontraste tu respuesta/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Escribir un correo' })).not.toBeInTheDocument();
    expect(document.body.textContent).not.toContain('soporte@moica.ni');
    expect(document.body.textContent).not.toContain('@');
  });

  it('con correo configurado ofrece el enlace y copiar la dirección', async () => {
    const persona = userEvent.setup();
    const escribir = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(escribir);
    renderizarConProveedores(<CentroDeAyuda correo="ayuda@ejemplo.test" />);

    expect(screen.getByRole('link', { name: 'Escribir un correo' })).toHaveAttribute(
      'href',
      'mailto:ayuda@ejemplo.test'
    );
    await persona.click(screen.getByRole('button', { name: 'Copiar dirección' }));
    expect(escribir).toHaveBeenCalledWith('ayuda@ejemplo.test');
    expect(await screen.findByRole('status')).toHaveTextContent('Dirección copiada.');
  });

  it('avisa si el navegador no deja copiar', async () => {
    const persona = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denegado'));
    renderizarConProveedores(<ContactoDeAyuda correo="ayuda@ejemplo.test" />);

    await persona.click(screen.getByRole('button', { name: 'Copiar dirección' }));
    expect(await screen.findByRole('status')).toHaveTextContent(/No pudimos copiarla/);
  });
});

describe('correoPublicoDeAyuda', () => {
  it('acepta un correo válido y descarta lo demás', () => {
    expect(correoPublicoDeAyuda('  ayuda@ejemplo.test ')).toBe('ayuda@ejemplo.test');
    expect(correoPublicoDeAyuda(undefined)).toBeNull();
    expect(correoPublicoDeAyuda('')).toBeNull();
    expect(correoPublicoDeAyuda('no es un correo')).toBeNull();
  });

  it('nunca publica el marcador soporte@moica.ni', () => {
    expect(correoPublicoDeAyuda('soporte@moica.ni')).toBeNull();
    expect(correoPublicoDeAyuda('Soporte@Moica.NI')).toBeNull();
  });
});

describe('configuración pública del correo de ayuda', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  async function leerConfiguracion() {
    vi.resetModules();
    return (await import('./correoDeAyuda')).CORREO_DE_AYUDA;
  }

  it('habilitada: toma el correo de VITE_MOICA_CORREO_DE_AYUDA', async () => {
    vi.stubEnv('VITE_MOICA_CORREO_DE_AYUDA', 'ayuda@ejemplo.test');
    expect(await leerConfiguracion()).toBe('ayuda@ejemplo.test');
  });

  it.each([
    ['sin definir', undefined],
    ['vacía', ''],
    ['con el marcador del proyecto', 'soporte@moica.ni'],
    ['con un valor que no es un correo', 'ayuda'],
  ])('deshabilitada: %s no muestra contacto', async (_caso, valor) => {
    if (valor === undefined) {
      vi.stubEnv('VITE_MOICA_CORREO_DE_AYUDA', undefined as unknown as string);
    } else {
      vi.stubEnv('VITE_MOICA_CORREO_DE_AYUDA', valor);
    }
    expect(await leerConfiguracion()).toBeNull();
  });
});
