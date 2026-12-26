import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../../App';
import {
  catalogoDeEjemplo,
  cuerpoDeError,
  detallePublicoDeServicioDeEjemplo,
  instalarApiFalsa,
  precioDeEjemplo,
  sesionDeEjemplo,
  solicitudDeServicioDeEjemplo,
  type ApiFalsa,
} from '../../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../../pruebas/utilidades';

describe('Nueva solicitud', () => {
  let api: ApiFalsa;

  beforeEach(() => {
    api = instalarApiFalsa();
    document.cookie = 'XSRF-TOKEN=token-de-prueba';
    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: 2 }),
    });
    api.responder('GET /api/catalogos/departamentos', { estado: 200, cuerpo: catalogoDeEjemplo() });
    api.responder('GET /api/servicios/10', {
      estado: 200,
      cuerpo: detallePublicoDeServicioDeEjemplo(),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('exige descripción, municipio y ubicación antes de enviar', async () => {
    const persona = userEvent.setup();
    renderizarConProveedores(<App />, '/explorar/servicios/10/solicitar');

    await persona.click(await screen.findByRole('button', { name: 'Enviar solicitud' }));

    expect(await screen.findByText('Describe lo que necesitas.')).toBeVisible();
    expect(screen.getByText('Elige el municipio.')).toBeVisible();
    expect(screen.getByText('Indica la dirección, el sector o una referencia.')).toBeVisible();
    expect(api.ultima('POST /api/solicitudes')).toBeUndefined();
  });

  it('muestra el precio completo y si se negocia antes de enviar', async () => {
    api.responder('GET /api/servicios/10', {
      estado: 200,
      cuerpo: detallePublicoDeServicioDeEjemplo(
        precioDeEjemplo({
          modalidadPrecio: 'FIJO',
          precioReferencia: 150,
          unidadPrecio: 'HORA',
          precioNegociable: true,
        })
      ),
    });
    renderizarConProveedores(<App />, '/explorar/servicios/10/solicitar');

    const precio = await screen.findByRole('region', { name: 'Precio publicado' });
    expect(precio).toHaveTextContent('Reparación de fugas');
    expect(precio).toHaveTextContent('C$150 por hora');
    expect(precio).toHaveTextContent(
      'Es una tarifa: el total depende de la cantidad. Precio negociable'
    );
  });

  it('sin el precio no deja solicitar, y permite reintentar', async () => {
    const persona = userEvent.setup();
    api.responder('GET /api/servicios/10', {
      estado: 500,
      cuerpo: cuerpoDeError(500, 'ERROR_INTERNO', 'Algo falló en Moica.'),
    });
    renderizarConProveedores(<App />, '/explorar/servicios/10/solicitar');

    expect(await screen.findByText(/No pudimos cargar el precio/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Enviar solicitud' })).not.toBeInTheDocument();

    api.responder('GET /api/servicios/10', {
      estado: 200,
      cuerpo: detallePublicoDeServicioDeEjemplo(),
    });
    await persona.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('button', { name: 'Enviar solicitud' })).toBeEnabled();
  });

  it('envía una solicitud válida y abre el detalle', async () => {
    const persona = userEvent.setup();
    const creada = solicitudDeServicioDeEjemplo();
    api.responder('POST /api/solicitudes', { estado: 201, cuerpo: creada });
    api.responder('GET /api/solicitudes/21', { estado: 200, cuerpo: creada });

    renderizarConProveedores(<App />, '/explorar/servicios/10/solicitar');

    await persona.type(
      await screen.findByLabelText('Qué necesitas'),
      'Se fugará el lavamanos del baño principal.'
    );
    await persona.selectOptions(screen.getByLabelText('Municipio'), '3');
    await persona.type(
      screen.getByLabelText('Dirección, sector o referencia'),
      'De la UCA dos cuadras al lago, portón verde.'
    );
    await persona.type(screen.getByLabelText('Fecha preferida (opcional)'), '2026-09-15');
    await persona.click(screen.getByRole('button', { name: 'Enviar solicitud' }));

    await waitFor(() => {
      expect(api.ultima('POST /api/solicitudes')?.cuerpo).toEqual({
        idServicioPublicado: 10,
        descripcionNecesidad: 'Se fugará el lavamanos del baño principal.',
        idMunicipio: 3,
        indicacionUbicacion: 'De la UCA dos cuadras al lago, portón verde.',
        fechaPreferida: '2026-09-15',
        // Solo los campos económicos, tal como los mostró la pantalla.
        precioVisto: precioDeEjemplo(),
      });
    });

    expect(await screen.findByRole('heading', { name: 'Reparación de fugas' })).toBeVisible();
  });

  it('si el precio cambió antes de enviar, conserva lo escrito y exige revisarlo', async () => {
    const persona = userEvent.setup();
    const fijo = (precioReferencia: number) =>
      precioDeEjemplo({
        modalidadPrecio: 'FIJO',
        precioReferencia,
        unidadPrecio: 'TRABAJO',
        precioNegociable: false,
      });
    api.responder('GET /api/servicios/10', {
      estado: 200,
      cuerpo: detallePublicoDeServicioDeEjemplo(fijo(800)),
    });
    api.responder('POST /api/solicitudes', {
      estado: 409,
      cuerpo: cuerpoDeError(409, 'PRECIO_CAMBIADO', 'El precio de este servicio cambió.'),
    });
    renderizarConProveedores(<App />, '/explorar/servicios/10/solicitar');

    await persona.type(await screen.findByLabelText('Qué necesitas'), 'Una visita.');
    await persona.selectOptions(screen.getByLabelText('Municipio'), '3');
    await persona.type(screen.getByLabelText('Dirección, sector o referencia'), 'Portón verde');
    api.responder('GET /api/servicios/10', {
      estado: 200,
      cuerpo: detallePublicoDeServicioDeEjemplo(fijo(1000)),
    });
    await persona.click(screen.getByRole('button', { name: 'Enviar solicitud' }));

    const aviso = await screen.findByText(/El precio cambió/);
    expect(aviso).toHaveTextContent('era C$800 por trabajo y ahora es C$1,000 por trabajo');
    expect(screen.getByRole('button', { name: 'Enviar solicitud' })).toBeDisabled();
    expect(screen.getByLabelText('Qué necesitas')).toHaveValue('Una visita.');

    const creada = solicitudDeServicioDeEjemplo();
    api.responder('POST /api/solicitudes', { estado: 201, cuerpo: creada });
    api.responder('GET /api/solicitudes/21', { estado: 200, cuerpo: creada });
    await persona.click(screen.getByRole('button', { name: 'Revisé el precio nuevo, continuar' }));
    await persona.click(screen.getByRole('button', { name: 'Enviar solicitud' }));

    await waitFor(() =>
      expect(api.ultima('POST /api/solicitudes')?.cuerpo).toMatchObject({
        descripcionNecesidad: 'Una visita.',
        precioVisto: fijo(1000),
      })
    );
  });

  it('si solo cambió la preferencia de negociar, la muestra antes de enviar', async () => {
    const persona = userEvent.setup();
    const conPreferencia = (precioNegociable: boolean) => ({
      estado: 200,
      cuerpo: detallePublicoDeServicioDeEjemplo(
        precioDeEjemplo({
          modalidadPrecio: 'FIJO',
          precioReferencia: 800,
          unidadPrecio: 'TRABAJO',
          precioNegociable,
        })
      ),
    });
    api.responder('GET /api/servicios/10', conPreferencia(false));
    api.responder('POST /api/solicitudes', {
      estado: 409,
      cuerpo: cuerpoDeError(409, 'PRECIO_CAMBIADO', 'El precio de este servicio cambió.'),
    });
    renderizarConProveedores(<App />, '/explorar/servicios/10/solicitar');
    await persona.type(await screen.findByLabelText('Qué necesitas'), 'Una visita.');
    await persona.selectOptions(screen.getByLabelText('Municipio'), '3');
    await persona.type(screen.getByLabelText('Dirección, sector o referencia'), 'Portón verde');
    api.responder('GET /api/servicios/10', conPreferencia(true));
    await persona.click(screen.getByRole('button', { name: 'Enviar solicitud' }));

    expect(await screen.findByText(/El precio cambió/)).toHaveTextContent(
      'era C$800 por trabajo (precio no negociable) y ahora es C$800 por trabajo (precio negociable)'
    );
  });

  it('muestra el error de negocio del backend', async () => {
    const persona = userEvent.setup();
    api.responder('POST /api/solicitudes', {
      estado: 409,
      cuerpo: cuerpoDeError(
        409,
        'SERVICIO_PROPIO',
        'No puedes solicitar un servicio publicado por tu propia cuenta.'
      ),
    });

    renderizarConProveedores(<App />, '/explorar/servicios/10/solicitar');

    await persona.type(await screen.findByLabelText('Qué necesitas'), 'Necesito una visita.');
    await persona.selectOptions(screen.getByLabelText('Municipio'), '3');
    await persona.type(screen.getByLabelText('Dirección, sector o referencia'), 'Portón verde');
    await persona.click(screen.getByRole('button', { name: 'Enviar solicitud' }));

    expect(
      await screen.findByText('No puedes solicitar un servicio publicado por tu propia cuenta.')
    ).toBeVisible();
  });

  it('desde el detalle público invita a solicitar con sesión', async () => {
    renderizarConProveedores(<App />, '/explorar/servicios/10');

    expect(await screen.findByRole('link', { name: 'Solicitar este servicio' })).toBeVisible();
  });

  it('desde el detalle no ofrece solicitar el servicio propio', async () => {
    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: 1 }),
    });

    renderizarConProveedores(<App />, '/explorar/servicios/10');

    expect(
      await screen.findByText('No puedes solicitar un servicio publicado por tu propia cuenta.')
    ).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Solicitar este servicio' })).not.toBeInTheDocument();
  });

  it('una cuenta restringida no ve solicitar en el detalle público', async () => {
    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: 2, estadoCuenta: 'RESTRINGIDA_TEMPORAL' }),
    });

    renderizarConProveedores(<App />, '/explorar/servicios/10');

    expect(
      await screen.findByText('Tu cuenta está restringida y por ahora no puede enviar solicitudes.')
    ).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Solicitar este servicio' })).not.toBeInTheDocument();
  });

  it('una cuenta restringida no abre el formulario por la URL', async () => {
    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: 2, estadoCuenta: 'RESTRINGIDA_TEMPORAL' }),
    });

    renderizarConProveedores(<App />, '/explorar/servicios/10/solicitar');

    expect(
      await screen.findByText('Tu cuenta está restringida y por ahora no puede enviar solicitudes.')
    ).toBeVisible();
    expect(screen.queryByLabelText('Qué necesitas')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Enviar solicitud' })).not.toBeInTheDocument();
    expect(api.ultima('POST /api/solicitudes')).toBeUndefined();
  });
});
