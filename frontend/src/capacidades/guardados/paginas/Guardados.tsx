import { useState, type KeyboardEvent } from 'react';
import { Link, useSearchParams } from 'react-router';

import { BarraLateral, Boton, PieDePagina } from '../../../comun/componentes/ui';
import { useSesionActual } from '../../auth';
import { precioEnFila } from '../../busqueda/presentacion';
import {
  RUTA_EXPLORAR,
  rutaDeDetalleDeServicio,
  rutaDePrestadorPublico,
} from '../../busqueda/rutas';
import { DESTINOS_DE_BARRA } from '../../destinosDeBarra';
import { useCambioDeGuardado, useGuardados } from '../hooks/useGuardados';
import type { ListaDeGuardados, TipoDeGuardado } from '../tipos';
import estilos from './guardados.module.css';

const PESTANIAS = [
  { id: 'servicios', nombre: 'Servicios' },
  { id: 'prestadores', nombre: 'Prestadores' },
] as const;

type Pestania = (typeof PESTANIAS)[number]['id'];

/** Lista privada de la cuenta, con servicios y prestadores en pestañas separadas. */
export default function Guardados() {
  const sesion = useSesionActual();
  const idUsuario = sesion.data?.usuario.idUsuario;
  const lista = useGuardados(idUsuario);
  const [parametros, setParametros] = useSearchParams();
  const [aviso, setAviso] = useState('');
  const activa: Pestania = parametros.get('tipo') === 'prestadores' ? 'prestadores' : 'servicios';

  function elegir(pestania: Pestania) {
    setAviso('');
    setParametros({ tipo: pestania }, { replace: true });
  }

  function moverConFlechas(evento: KeyboardEvent<HTMLButtonElement>) {
    if (evento.key !== 'ArrowLeft' && evento.key !== 'ArrowRight') {
      return;
    }
    const otra = activa === 'servicios' ? 'prestadores' : 'servicios';
    elegir(otra);
    document.getElementById(`pestania-${otra}`)?.focus();
  }

  return (
    <div className={estilos.pagina}>
      <div className={estilos.barraLateral}>
        <BarraLateral destinos={DESTINOS_DE_BARRA} />
      </div>
      <div className={estilos.envoltorio}>
        <main className={estilos.principal}>
          <h1 className={estilos.titulo}>Guardados</h1>
          <p className={estilos.nota}>Solo vos ves esta lista.</p>

          <div className={estilos.pestanias} role="tablist" aria-label="Tipo de guardado">
            {PESTANIAS.map(({ id, nombre }) => (
              <button
                key={id}
                id={`pestania-${id}`}
                type="button"
                role="tab"
                aria-selected={activa === id}
                aria-controls="panel-guardados"
                tabIndex={activa === id ? 0 : -1}
                className={estilos.pestania}
                onClick={() => elegir(id)}
                onKeyDown={moverConFlechas}
              >
                {nombre}
              </button>
            ))}
          </div>

          <p className={estilos.nota} role="status">
            {aviso}
          </p>

          <div id="panel-guardados" role="tabpanel" aria-labelledby={`pestania-${activa}`}>
            {lista.isPending ? (
              <p className={estilos.nota} role="status">
                Cargando tus guardados…
              </p>
            ) : lista.data === undefined ? (
              <div className={estilos.elemento} role="alert">
                <p>No pudimos consultar tus guardados. {lista.error.message}</p>
                <Boton variante="contorno" onClick={() => void lista.refetch()}>
                  Reintentar
                </Boton>
              </div>
            ) : (
              idUsuario !== undefined && (
                <Elementos
                  idUsuario={idUsuario}
                  lista={lista.data}
                  activa={activa}
                  alQuitar={(nombre) => setAviso(`Quitaste ${nombre} de tus guardados.`)}
                />
              )
            )}
          </div>
        </main>
        <PieDePagina />
      </div>
    </div>
  );
}

function Elementos({
  idUsuario,
  lista,
  activa,
  alQuitar,
}: {
  idUsuario: number;
  lista: ListaDeGuardados;
  activa: Pestania;
  alQuitar: (nombre: string) => void;
}) {
  const elementos =
    activa === 'servicios'
      ? lista.servicios.map(({ idServicioPublicado, servicio }) => ({
          tipo: 'servicio' as const,
          id: idServicioPublicado,
          visible:
            servicio === null
              ? null
              : {
                  nombre: servicio.nombre,
                  detalle: `${servicio.prestador.nombrePublico} · ${precioEnFila(servicio.precioReferencia)}`,
                  ruta: rutaDeDetalleDeServicio(idServicioPublicado),
                },
        }))
      : lista.prestadores.map(({ idPrestador, prestador }) => ({
          tipo: 'prestador' as const,
          id: idPrestador,
          visible:
            prestador === null
              ? null
              : {
                  nombre: prestador.nombrePublico,
                  detalle:
                    prestador.disponibilidad === 'DISPONIBLE'
                      ? prestador.municipioPrincipal.nombreMunicipio
                      : `${prestador.municipioPrincipal.nombreMunicipio} · No disponible para contratar`,
                  ruta: rutaDePrestadorPublico(idPrestador),
                },
        }));

  if (elementos.length === 0) {
    return (
      <p className={estilos.nota}>
        {activa === 'servicios'
          ? 'Todavía no guardaste servicios. '
          : 'Todavía no guardaste prestadores. '}
        <Link to={RUTA_EXPLORAR}>Explorar servicios</Link>
      </p>
    );
  }

  return (
    <ul className={estilos.lista}>
      {elementos.map((elemento) => (
        <Elemento
          key={`${elemento.tipo}-${elemento.id}`}
          idUsuario={idUsuario}
          alQuitar={alQuitar}
          {...elemento}
        />
      ))}
    </ul>
  );
}

function Elemento({
  idUsuario,
  tipo,
  id,
  visible,
  alQuitar,
}: {
  idUsuario: number;
  tipo: TipoDeGuardado;
  id: number;
  visible: { nombre: string; detalle: string; ruta: string } | null;
  alQuitar: (nombre: string) => void;
}) {
  const nombre = visible?.nombre ?? `un ${tipo} no disponible`;
  const cambio = useCambioDeGuardado(idUsuario, tipo, id, () => alQuitar(nombre));

  return (
    <li className={estilos.elemento}>
      {visible === null ? (
        <p className={estilos.nota}>Este {tipo} ya no está disponible.</p>
      ) : (
        <p>
          <Link className={estilos.enlace} to={visible.ruta}>
            {visible.nombre}
          </Link>
          <span className={estilos.nota}> {visible.detalle}</span>
        </p>
      )}
      <Boton
        variante="contorno"
        aria-label={`Quitar ${visible?.nombre ?? `${tipo} no disponible`} de guardados`}
        disabled={cambio.isPending}
        onClick={() => cambio.mutate('quitar')}
      >
        {cambio.isPending ? 'Quitando…' : 'Quitar'}
      </Boton>
      {cambio.isError && <p role="alert">{cambio.error.message}</p>}
    </li>
  );
}
