import { describe, expect, it } from 'vitest';

import {
  conversacionesDeBandeja,
  esperaTuRespuesta,
  estadoVisibleDeConversacion,
  filtrarConversaciones,
  horaDeMensaje,
  inicialesDeNombre,
  instanteDeLista,
  horarioParaElCampo,
  horarioVisible,
  nombreDeContraparte,
  resumenDeOferta,
} from './presentacion';
import { acuerdoDeEjemplo, ofertaDeEjemplo } from '../../pruebas/apiFalsa';
import type { ResumenDeSolicitudServicio } from './tipos';

function resumen(cambios: Partial<ResumenDeSolicitudServicio> = {}): ResumenDeSolicitudServicio {
  return {
    idSolicitudServicio: 21,
    idServicioPublicado: 10,
    nombreServicio: 'Reparación de fugas',
    idCliente: 2,
    nombreCliente: 'Ana Cliente',
    idPrestador: 1,
    nombrePublicoPrestador: 'Taller La Esperanza',
    idMunicipio: 3,
    nombreMunicipio: 'Managua',
    estadoActual: 'ACEPTADA',
    fechaPreferida: null,
    fechaCreacion: '2026-08-29T10:00:00-06:00',
    tieneChat: true,
    oferta: null,
    acuerdo: null,
    ajuste: null,
    ...cambios,
  };
}

describe('presentación de la bandeja de mensajes', () => {
  it('incluye las que tienen hilo, estén o no contratadas, y deja fuera las demás', () => {
    const bandeja = conversacionesDeBandeja(
      [
        resumen({ idSolicitudServicio: 1, estadoActual: 'PENDIENTE' }),
        resumen({ idSolicitudServicio: 2, estadoActual: 'PENDIENTE', tieneChat: false }),
        resumen({ idSolicitudServicio: 3, estadoActual: 'RECHAZADA' }),
        resumen({ idSolicitudServicio: 4, estadoActual: 'CANCELADA', tieneChat: false }),
      ],
      undefined
    );

    expect(bandeja.map((item) => item.idSolicitudServicio)).toEqual([1, 3]);
  });

  it('une enviadas y recibidas, descarta duplicados y ordena por la más reciente', () => {
    const antiguas = [
      resumen({
        idSolicitudServicio: 10,
        estadoActual: 'ACEPTADA',
        fechaCreacion: '2026-08-01T10:00:00-06:00',
      }),
      resumen({ idSolicitudServicio: 11, estadoActual: 'PENDIENTE', tieneChat: false }),
    ];
    const recientes = [
      resumen({
        idSolicitudServicio: 10,
        estadoActual: 'ACEPTADA',
        fechaCreacion: '2026-08-01T10:00:00-06:00',
      }),
      resumen({
        idSolicitudServicio: 30,
        estadoActual: 'COMPLETADA',
        fechaCreacion: '2026-08-30T10:00:00-06:00',
      }),
    ];

    const bandeja = conversacionesDeBandeja(antiguas, recientes);

    expect(bandeja.map((item) => item.idSolicitudServicio)).toEqual([30, 10]);
  });

  it('nombra a la contraparte según el rol de la sesión', () => {
    const item = resumen();
    expect(nombreDeContraparte(item, 1)).toBe('Ana Cliente');
    expect(nombreDeContraparte(item, 2)).toBe('Taller La Esperanza');
  });

  it('filtra por nombre de la contraparte o del servicio', () => {
    const items = [
      resumen(),
      resumen({
        idSolicitudServicio: 22,
        nombreServicio: 'Electricidad',
        nombreCliente: 'Bruno Pérez',
        nombrePublicoPrestador: 'Electro Sur',
      }),
    ];

    expect(filtrarConversaciones(items, 'esperanza', 2)).toHaveLength(1);
    expect(filtrarConversaciones(items, 'electric', 1)[0]?.nombreServicio).toBe('Electricidad');
    expect(filtrarConversaciones(items, 'no-existe', 1)).toHaveLength(0);
    expect(filtrarConversaciones(items, '  ', 1)).toHaveLength(2);
  });

  it('lee como en línea una conversación viva y con el estado si ya cerró', () => {
    expect(estadoVisibleDeConversacion('PENDIENTE')).toBe('Antes de contratar');
    expect(estadoVisibleDeConversacion('ACEPTADA')).toBe('En línea');
    expect(estadoVisibleDeConversacion('COMPLETADA')).toBe('Completada');
    expect(estadoVisibleDeConversacion('CANCELADA')).toBe('Cancelada');
  });

  it('saca iniciales del nombre público', () => {
    expect(inicialesDeNombre('Ana Cliente')).toBe('AC');
    expect(inicialesDeNombre('Erving')).toBe('ER');
    expect(inicialesDeNombre('   ')).toBe('');
  });

  it('formatea instantes y conserva el texto si la fecha no es válida', () => {
    expect(horaDeMensaje('no-es-fecha')).toBe('no-es-fecha');
    expect(horaDeMensaje('2026-08-29T11:05:00-06:00')).not.toBe('2026-08-29T11:05:00-06:00');
    expect(instanteDeLista('no-es-fecha')).toBe('no-es-fecha');
    expect(instanteDeLista('2026-08-29T11:05:00-06:00')).not.toBe('2026-08-29T11:05:00-06:00');
  });
});

describe('presentación de una oferta', () => {
  it('muestra el horario en hora de Nicaragua, no en la del dispositivo', () => {
    expect(horarioVisible('2099-01-20T03:30:00Z')).toMatch(/19 de enero de 2099.*9:30/);
    expect(horarioParaElCampo('2099-01-20T03:30:00Z')).toBe('2099-01-19T21:30');
  });

  it('resume cada propuesta para poder compararlas sin abrirlas', () => {
    const conOferta = (cambios: Parameters<typeof ofertaDeEjemplo>[0]) =>
      resumen({ estadoActual: 'PENDIENTE', oferta: ofertaDeEjemplo(cambios) });

    expect(resumenDeOferta(resumen({ estadoActual: 'PENDIENTE' }), 2)).toBe('Sin oferta todavía');
    expect(resumenDeOferta(conOferta({}), 2)).toMatch(/^Oferta por responder: C\$750/);
    expect(resumenDeOferta(conOferta({}), 1)).toMatch(/^Tu oferta, sin respuesta: C\$750/);
    expect(resumenDeOferta(conOferta({ estado: 'RECHAZADA' }), 2)).toMatch(/^Oferta rechazada/);
    expect(
      resumenDeOferta(
        conOferta({ unidadPrecio: 'HORA', importe: 200, cantidad: 3, total: '600.00' }),
        2
      )
    ).toMatch(/C\$200 por hora \(total C\$600\)/);
  });

  it('sabe de quién es el siguiente paso', () => {
    const pendiente = resumen({ estadoActual: 'PENDIENTE' });
    expect([1, 2].map((id) => esperaTuRespuesta(pendiente, id))).toEqual([true, false]);
    const ofertada = resumen({ estadoActual: 'PENDIENTE', oferta: ofertaDeEjemplo() });
    expect([1, 2].map((id) => esperaTuRespuesta(ofertada, id))).toEqual([false, true]);
    expect(esperaTuRespuesta(resumen(), 1)).toBe(false);
  });

  it('una contratada resume lo acordado y una histórica no inventa nada', () => {
    const cambiada = resumen({
      oferta: ofertaDeEjemplo({ estado: 'ACEPTADA' }),
      acuerdo: acuerdoDeEjemplo({ numero: 2, importe: 900, total: '900.00' }),
    });
    // Rige el último acuerdo, no la oferta con la que se contrató.
    expect(resumenDeOferta(cambiada, 2)).toMatch(/^Acordado: C\$900/);
    expect(resumenDeOferta(resumen(), 2)).toBeNull();
  });
});
