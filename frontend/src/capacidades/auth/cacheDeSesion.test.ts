import { describe, expect, it } from 'vitest';

import { sesionDeEjemplo } from '../../pruebas/apiFalsa';
import { CLAVE_DE_SESION, fijarSesion, olvidarSesion } from './cacheDeSesion';
import { crearClienteDeConsultas } from './clienteDeConsultas';

describe('una consulta de sesión atrasada', () => {
  it.each([
    ['otra cuenta que entró', sesionDeEjemplo({ idUsuario: 2 })],
    ['el cierre de sesión', null],
  ])('no deshace %s', async (_, despues) => {
    const cliente = crearClienteDeConsultas();
    cliente.setQueryData(CLAVE_DE_SESION, sesionDeEjemplo());
    let responder = () => {};
    const enVuelo = cliente
      .fetchQuery({
        queryKey: CLAVE_DE_SESION,
        staleTime: 0,
        queryFn: () => new Promise((resolver) => (responder = () => resolver(sesionDeEjemplo()))),
      })
      .catch(() => undefined);

    if (despues === null) {
      olvidarSesion(cliente);
    } else {
      fijarSesion(cliente, despues);
    }
    responder();
    await enVuelo;

    expect(cliente.getQueryData(CLAVE_DE_SESION)).toEqual(despues);
  });
});
