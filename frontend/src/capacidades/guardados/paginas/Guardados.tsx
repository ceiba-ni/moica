import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';

import { BarraLateral, Boton, PieDePagina } from '../../../comun/componentes/ui';
import { precioVisible } from '../../../comun/precio';
import { useSesionActual } from '../../auth';
import {
  RUTA_EXPLORAR,
  rutaDeDetalleDeServicio,
  rutaDePrestadorPublico,
} from '../../busqueda/rutas';
import { useDestinosDeBarra } from '../../destinosDeBarra';
import SesionSinConfirmar from '../componentes/SesionSinConfirmar';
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

  // Sin identidad confirmada no queda en pantalla nada de la cuenta: ni listas ni avisos. El marco
  // no se desmonta, para que un clic en la barra no se pierda mientras se confirma.
  return (
    <Marco>
      {sesion.isFetching || sesion.isError ? (
        <SesionSinConfirmar sesion={sesion} />
      ) : (
        // La clave descarta avisos y estado privado en cuanto cambia la cuenta.
        <ListaPrivada key={idUsuario} idUsuario={idUsuario} />
      )}
    </Marco>
  );
}

function Marco({ children }: { children: ReactNode }) {
  const destinos = useDestinosDeBarra();
  return (
    <div className={estilos.pagina}>
      <div className={estilos.barraLateral}>
        <BarraLateral destinos={destinos} />
      </div>
      <div className={estilos.envoltorio}>
        <main className={estilos.principal}>
          <h1 className={estilos.titulo}>Guardados</h1>
          {children}
        </main>
        <PieDePagina />
      </div>
    </div>
  );
}

function ListaPrivada({ idUsuario }: { idUsuario: number | undefined }) {
  const lista = useGuardados(idUsuario);
  const [parametros, setParametros] = useSearchParams();
  const [aviso, setAviso] = useState('');
  const [fallo, setFallo] = useState('');
  const activa: Pestania = parametros.get('tipo') === 'prestadores' ? 'prestadores' : 'servicios';

  function elegir(pestania: Pestania) {
    setAviso('');
    setFallo('');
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

  // Guardado confirmado cuyos datos aún no llegaron: no hay tarjeta que afirmar todavía.
  const sinDatos =
    lista.data !== undefined &&
    (lista.data.servicios.some((item) => item.servicio === undefined) ||
      lista.data.prestadores.some((item) => item.prestador === undefined));

  return (
    <>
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

      {fallo !== '' && <p role="alert">{fallo}</p>}

      <div id="panel-guardados" role="tabpanel" aria-labelledby={`pestania-${activa}`}>
        {lista.isError ? (
          // Sin relectura no se sabe qué sigue visible: no se muestra ninguna tarjeta.
          <div className={estilos.elemento} role="alert">
            <p>No pudimos consultar tus guardados. {lista.error.message}</p>
            <Boton
              variante="contorno"
              disabled={lista.isFetching}
              onClick={() => {
                setFallo('');
                void lista.refetch();
              }}
            >
              Reintentar
            </Boton>
          </div>
        ) : lista.data === undefined || (sinDatos && lista.isFetching) ? (
          <p className={estilos.nota} role="status">
            Cargando tus guardados…
          </p>
        ) : (
          idUsuario !== undefined && (
            <Elementos
              idUsuario={idUsuario}
              lista={lista.data}
              activa={activa}
              alIntentar={() => {
                setAviso('');
                setFallo('');
              }}
              alQuitar={(nombre) => setAviso(`Quitaste ${nombre} de tus guardados.`)}
              alFallar={(error) => setFallo(error.message)}
            />
          )
        )}
      </div>
    </>
  );
}

function Elementos({
  idUsuario,
  lista,
  activa,
  ...acciones
}: {
  idUsuario: number;
  lista: ListaDeGuardados;
  activa: Pestania;
} & Acciones) {
  const elementos =
    activa === 'servicios'
      ? lista.servicios.map(({ idServicioPublicado, servicio }) => ({
          tipo: 'servicio' as const,
          id: idServicioPublicado,
          visible: !servicio
            ? null
            : {
                nombre: servicio.nombre,
                detalle: `${servicio.prestador.nombrePublico} · ${precioVisible(servicio)}`,
                ruta: rutaDeDetalleDeServicio(idServicioPublicado),
              },
        }))
      : lista.prestadores.map(({ idPrestador, prestador }) => ({
          tipo: 'prestador' as const,
          id: idPrestador,
          visible: !prestador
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
          {...acciones}
          {...elemento}
        />
      ))}
    </ul>
  );
}

interface Acciones {
  alIntentar: () => void;
  alQuitar: (nombre: string) => void;
  alFallar: (error: Error) => void;
}

function Elemento({
  idUsuario,
  tipo,
  id,
  visible,
  alIntentar,
  alQuitar,
  alFallar,
}: {
  idUsuario: number;
  tipo: TipoDeGuardado;
  id: number;
  visible: { nombre: string; detalle: string; ruta: string } | null;
} & Acciones) {
  const nombre = visible?.nombre ?? `un ${tipo} no disponible`;
  const cambio = useCambioDeGuardado(idUsuario, tipo, id, () => alQuitar(nombre), alFallar);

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
        onClick={() => {
          alIntentar();
          cambio.mutate('quitar');
        }}
      >
        {cambio.isPending ? 'Quitando…' : 'Quitar'}
      </Boton>
    </li>
  );
}
