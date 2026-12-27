import { useEffect, useMemo, useRef, useState, type SVGProps } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';

import logoHorizontal from '../../../assets/logos/moica-horizontal.png';
import logoIcono from '../../../assets/logos/moica-icono.svg';
import { RUTA_ADMIN } from '../../admin';
import {
  RUTA_INICIO_SESION,
  RUTA_SEGURIDAD,
  mensajeDeCierreFallido,
  useCierreSesion,
  useSesionActual,
} from '../../auth';
import { useAccesoPrincipal } from '../../accesoPrincipal';
import { RUTA_PRESTADOR } from '../../prestador';
import { RUTA_SERVICIOS } from '../../servicio';
import { RUTA_SOLICITUDES } from '../../solicitud';
import { ErrorDeApi } from '../../../comun/api';
import {
  Boton,
  EnlaceDiferible,
  Entrada,
  IconoLupa,
  IconoPin,
  IconoX,
  PieDePagina,
  TextoEnEspera,
} from '../../../comun/componentes/ui';
import { esTotalDelTrabajo } from '../../../comun/precio';
import FiltrosPublicos from '../componentes/FiltrosPublicos';
import TarjetaDeServicio from '../componentes/TarjetaDeServicio';
import lista from '../componentes/tarjeta.module.css';
import { useDepartamentosPublicos, useServiciosPublicos } from '../hooks/useBusquedaPublica';
import { topeDePrecio } from '../presentacion';
import type { FiltrosDeBusqueda } from '../tipos';
import { RUTA_GUARDADOS } from '../../guardados/rutas';
import propios from './explorar.module.css';

const FILTROS_VACIOS: FiltrosDeBusqueda = {
  texto: '',
  idCategoria: '',
  idSubcategoria: '',
  idMunicipio: '',
  precioMaximo: '',
  etiqueta: '',
};

function filtrosDesdeParametros(params: URLSearchParams): FiltrosDeBusqueda {
  return {
    texto: params.get('texto') ?? '',
    idCategoria: params.get('idCategoria') ?? '',
    idSubcategoria: params.get('idSubcategoria') ?? '',
    idMunicipio: params.get('idMunicipio') ?? '',
    precioMaximo: String(topeDePrecio(params.get('precioMaximo') ?? '') ?? ''),
    etiqueta: (params.get('etiqueta') ?? '').trim(),
  };
}

function parametrosDesdeFiltros(filtros: FiltrosDeBusqueda): Record<string, string> {
  const parametros: Record<string, string> = {};
  const texto = filtros.texto.trim();
  if (texto !== '') {
    parametros.texto = texto;
  }
  if (filtros.idCategoria !== '') {
    parametros.idCategoria = filtros.idCategoria;
  }
  if (filtros.idSubcategoria !== '') {
    parametros.idSubcategoria = filtros.idSubcategoria;
  }
  if (filtros.idMunicipio !== '') {
    parametros.idMunicipio = filtros.idMunicipio;
  }
  const tope = topeDePrecio(filtros.precioMaximo);
  if (tope !== null) {
    parametros.precioMaximo = String(tope);
  }
  if (filtros.etiqueta) {
    parametros.etiqueta = filtros.etiqueta;
  }
  return parametros;
}

/**
 * Exploración pública de servicios. No exige sesión.
 *
 * Solo el backend decide qué aparece: servicios activos de cuentas operativas, prestadores
 * disponibles y perfiles con al menos verificación básica. Los filtros iniciales salen de la
 * URL para que el hero de la portada pueda abrir esta pantalla con un texto.
 */
export default function ExplorarServicios() {
  const [parametros, setParametros] = useSearchParams();
  const aplicados = filtrosDesdeParametros(parametros);
  const serialDeUrl = parametros.toString();
  const [borrador, setBorrador] = useState<FiltrosDeBusqueda>(aplicados);
  const [serialVisto, setSerialVisto] = useState(serialDeUrl);
  const resultados = useServiciosPublicos(aplicados);

  // La URL manda al navegar (atrás/adelante o un enlace con query). Ajustar el
  // borrador durante el render evita un effect con setState.
  if (serialVisto !== serialDeUrl) {
    setSerialVisto(serialDeUrl);
    setBorrador(aplicados);
  }

  // La API devuelve el listado completo, sin páginas, así que filtrar aquí no deja coincidencias
  // fuera. Un mínimo, una tarifa o una referencia no prometen un total y A convenir no es cero.
  const tope = topeDePrecio(aplicados.precioMaximo);
  const serviciosFiltrados = useMemo(() => {
    const todos = resultados.data ?? [];
    return tope === null
      ? todos
      : todos.filter(
          (servicio) =>
            esTotalDelTrabajo(servicio) &&
            servicio.precioReferencia !== null &&
            servicio.precioReferencia <= tope
        );
  }, [resultados.data, tope]);
  // Un tope que no se puede comparar sale de la dirección, que así dice lo que se aplica. El aviso
  // viaja con esa entrada del historial y se va con la próxima búsqueda.
  const topeInvalido = tope === null && (parametros.get('precioMaximo') ?? '') !== '';
  const topeDescartado = useLocation().state?.topeDescartado === true;
  useEffect(() => {
    if (topeInvalido) {
      const limpios = new URLSearchParams(serialDeUrl);
      limpios.delete('precioMaximo');
      setParametros(limpios, { replace: true, state: { topeDescartado: true } });
    }
  }, [topeInvalido, serialDeUrl, setParametros]);
  const sinTotalComparable =
    tope === null
      ? 0
      : (resultados.data ?? []).filter((servicio) => !esTotalDelTrabajo(servicio)).length;

  function aplicar(siguientes?: FiltrosDeBusqueda) {
    const destino = siguientes ?? borrador;
    setBorrador(destino);
    setParametros(parametrosDesdeFiltros(destino), { replace: true });
  }

  const texto = aplicados.texto.trim();
  const hayOtrosFiltros = Object.keys(parametrosDesdeFiltros(aplicados)).length > 1;
  const tituloRef = useRef<HTMLHeadingElement>(null);

  /** El botón que quita el filtro desaparece con él: el foco pasa al título de los resultados. */
  function quitarFiltro(cambio: Partial<FiltrosDeBusqueda>) {
    aplicar({ ...aplicados, ...cambio });
    tituloRef.current?.focus();
  }

  return (
    <div className={propios.paginaExplorar}>
      <BarraDeExploracion
        filtros={borrador}
        onCambiar={setBorrador}
        onAplicar={(siguientes) => aplicar(siguientes)}
      />

      <div className={propios.cuerpoExplorar}>
        <FiltrosPublicos
          filtros={borrador}
          onCambiar={setBorrador}
          onAplicar={(siguientes) => aplicar(siguientes)}
          onLimpiar={() => {
            setBorrador(FILTROS_VACIOS);
            setParametros({}, { replace: true });
          }}
        />

        <main className={propios.principalExplorar}>
          <header className={propios.encabezadoDeResultados}>
            <h1 ref={tituloRef} tabIndex={-1} className={propios.tituloDeResultados}>
              Explorar servicios
            </h1>
            {aplicados.etiqueta && (
              <ul className={propios.filtrosActivos} aria-label="Búsqueda actual">
                {texto !== '' && (
                  <FiltroActivo
                    nombre="Texto"
                    valor={texto}
                    onQuitar={() => quitarFiltro({ texto: '' })}
                  />
                )}
                <FiltroActivo
                  nombre="Etiqueta"
                  valor={aplicados.etiqueta}
                  onQuitar={() => quitarFiltro({ etiqueta: '' })}
                />
              </ul>
            )}
            {topeDescartado && (
              <p className={propios.estado} role="status">
                El precio máximo del enlace no es un importe válido, así que no se aplicó.
              </p>
            )}
            {tope !== null && sinTotalComparable > 0 && (
              <p className={propios.estado} role="status">
                Fuera de la comparación:{' '}
                {sinTotalComparable === 1 ? '1 servicio' : `${sinTotalComparable} servicios`} sin
                precio fijo por trabajo (mínimos, tarifas, referencias o a convenir).{' '}
                <button
                  className={propios.reintentar}
                  type="button"
                  onClick={() => aplicar({ ...aplicados, precioMaximo: '' })}
                >
                  Quitar el tope
                </button>
              </p>
            )}
          </header>

          {resultados.isPending && (
            <p className={propios.estado} role="status">
              Buscando servicios…
            </p>
          )}

          {resultados.isError && (
            <p className={`${propios.aviso} ${propios.avisoDeError}`} role="alert">
              {resultados.error instanceof ErrorDeApi
                ? resultados.error.message
                : 'No pudimos cargar los servicios.'}{' '}
              <button
                className={propios.reintentar}
                type="button"
                onClick={() => void resultados.refetch()}
              >
                Reintentar
              </button>
            </p>
          )}

          {resultados.data !== undefined && serviciosFiltrados.length === 0 && (
            <p className={propios.vacio}>
              {aplicados.etiqueta
                ? `No hay servicios con la etiqueta «${aplicados.etiqueta}»${hayOtrosFiltros ? ' y esos filtros. Probá quitar alguno.' : '.'}`
                : 'No hay servicios que coincidan con esos filtros. Prueba otra combinación.'}
            </p>
          )}

          {serviciosFiltrados.length > 0 && (
            <ul className={lista.lista}>
              {serviciosFiltrados.map((servicio) => (
                <TarjetaDeServicio key={servicio.idServicioPublicado} servicio={servicio} />
              ))}
            </ul>
          )}
        </main>
      </div>

      <PieDePagina />
    </div>
  );
}

function FiltroActivo({
  nombre,
  valor,
  onQuitar,
}: {
  nombre: string;
  valor: string;
  onQuitar: () => void;
}) {
  return (
    <li className={propios.filtroActivo}>
      <span className={propios.valorDeFiltro}>
        {nombre}: {valor}
      </span>
      <button
        type="button"
        className={propios.quitarFiltro}
        aria-label={`Quitar ${nombre.toLowerCase()}: ${valor}`}
        onClick={onQuitar}
      >
        <IconoX />
      </button>
    </li>
  );
}

function BarraDeExploracion({
  filtros,
  onCambiar,
  onAplicar,
}: {
  filtros: FiltrosDeBusqueda;
  onCambiar: (filtros: FiltrosDeBusqueda) => void;
  onAplicar: (siguientes?: FiltrosDeBusqueda) => void;
}) {
  const sesion = useSesionActual();
  const departamentos = useDepartamentosPublicos();
  const usuario = sesion.data?.usuario;
  const inicial = usuario === undefined ? null : inicialDe(usuario.nombreCompleto);

  return (
    <header className={propios.barraSuperior}>
      <Link className={propios.marca} to="/" aria-label="Moica, ir al inicio">
        <img className={propios.logoIcono} src={logoIcono} alt="" />
        <img className={propios.logoCompleto} src={logoHorizontal} alt="" />
      </Link>

      <form
        className={propios.pildoraDeBusqueda}
        role="search"
        onSubmit={(evento) => {
          evento.preventDefault();
          onAplicar(filtros);
        }}
      >
        <div className={propios.campoDeBusqueda}>
          <Entrada
            variante="fusionada"
            type="search"
            autoComplete="off"
            aria-label="Buscar servicios"
            placeholder="Buscar servicios..."
            value={filtros.texto}
            onChange={(evento) => onCambiar({ ...filtros, texto: evento.target.value })}
            icono={<IconoLupa />}
          />
        </div>
        <span className={propios.divisorDePildora} aria-hidden="true" />
        <div className={propios.campoDeCiudad}>
          <span className={propios.iconoDeCiudad} aria-hidden="true">
            <IconoPin />
          </span>
          <select
            className={propios.selectDeCiudad}
            aria-label="Ciudad"
            value={filtros.idMunicipio}
            onChange={(evento) => {
              const siguientes = { ...filtros, idMunicipio: evento.target.value };
              onCambiar(siguientes);
              onAplicar(siguientes);
            }}
          >
            <option value="">Todo el país</option>
            {(departamentos.data ?? []).flatMap((departamento) =>
              departamento.municipios.map((municipio) => (
                <option key={municipio.idMunicipio} value={municipio.idMunicipio}>
                  {municipio.nombre}, NIC
                </option>
              ))
            )}
          </select>
        </div>
        <Boton type="submit" forma="pildora" className={propios.botonBuscar} aria-label="Buscar">
          <span className={propios.textoBuscar}>Buscar</span>
          <span className={propios.iconoBuscar} aria-hidden="true">
            <IconoLupa />
          </span>
        </Boton>
      </form>

      <div className={propios.accionesDeBarra}>
        <button type="button" className={propios.botonIcono} aria-label="Notificaciones">
          <IconoCampana />
        </button>
        {usuario === undefined || inicial === null ? (
          <Link className={propios.avatar} to={RUTA_INICIO_SESION} aria-label="Iniciar sesión">
            <IconoUsuario />
          </Link>
        ) : (
          <MenuUsuarioAvatar usuario={usuario} inicial={inicial} />
        )}
      </div>
    </header>
  );
}

function MenuUsuarioAvatar({
  usuario,
  inicial,
}: {
  usuario: { nombreCompleto: string; esAdministrador?: boolean };
  inicial: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const { mostrado, enlace, control } = useAccesoPrincipal();
  const cierre = useCierreSesion();
  const avisoDeCierre = mensajeDeCierreFallido(cierre.error);
  const contenedorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function manejarClicFuera(evento: MouseEvent) {
      if (contenedorRef.current && !contenedorRef.current.contains(evento.target as Node)) {
        setAbierto(false);
      }
    }
    if (abierto) {
      document.addEventListener('mousedown', manejarClicFuera);
    }
    return () => {
      document.removeEventListener('mousedown', manejarClicFuera);
    };
  }, [abierto]);

  return (
    <div ref={contenedorRef} className={propios.menuUsuarioContenedor}>
      <button
        type="button"
        className={propios.avatarBoton}
        aria-expanded={abierto}
        aria-haspopup="true"
        aria-label={`Cuenta de ${usuario.nombreCompleto}`}
        onClick={() => setAbierto((prev) => !prev)}
      >
        {inicial}
      </button>

      {abierto && (
        <ul className={propios.panelDeSesion} role="menu">
          {mostrado === 'prestador' && enlace && control && (
            <li>
              <EnlaceDiferible
                {...control}
                className={propios.opcionDeSesion}
                onClick={() => setAbierto(false)}
              >
                <TextoEnEspera pendiente={control.pendiente} enEspera="Cargando…">
                  {enlace.texto}
                </TextoEnEspera>
              </EnlaceDiferible>
            </li>
          )}
          <li>
            <Link
              className={propios.opcionDeSesion}
              to={RUTA_PRESTADOR}
              onClick={() => setAbierto(false)}
            >
              Mi perfil de prestador
            </Link>
          </li>
          <li>
            <Link
              className={propios.opcionDeSesion}
              to={RUTA_SERVICIOS}
              onClick={() => setAbierto(false)}
            >
              Mis servicios
            </Link>
          </li>
          <li>
            <Link
              className={propios.opcionDeSesion}
              to={RUTA_SOLICITUDES}
              onClick={() => setAbierto(false)}
            >
              Mis solicitudes
            </Link>
          </li>
          <li>
            <Link
              className={propios.opcionDeSesion}
              to={RUTA_GUARDADOS}
              onClick={() => setAbierto(false)}
            >
              Guardados
            </Link>
          </li>
          <li>
            <Link
              className={propios.opcionDeSesion}
              to={RUTA_SEGURIDAD}
              onClick={() => setAbierto(false)}
            >
              Seguridad de la cuenta
            </Link>
          </li>
          {usuario.esAdministrador && (
            <li>
              <Link
                className={propios.opcionDeSesion}
                to={RUTA_ADMIN}
                onClick={() => setAbierto(false)}
              >
                Área administrativa
              </Link>
            </li>
          )}
          <li>
            <button
              type="button"
              className={propios.opcionDeSesion}
              onClick={() => {
                setAbierto(false);
                cierre.solicitarCierre();
              }}
              disabled={cierre.isPending}
            >
              {cierre.isPending ? 'Cerrando sesión…' : 'Cerrar sesión'}
            </button>
          </li>
        </ul>
      )}
      {avisoDeCierre !== null && (
        <p className={propios.avisoDeCierre} role="alert">
          {avisoDeCierre}
        </p>
      )}
    </div>
  );
}

function inicialDe(nombreCompleto: string): string {
  const primero = nombreCompleto.trim().split(/\s+/)[0] ?? '';
  return primero.slice(0, 1).toUpperCase();
}

type PropiedadesDeIcono = SVGProps<SVGSVGElement>;

function Trazo({ children, ...rest }: PropiedadesDeIcono) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

function IconoCampana() {
  return (
    <Trazo>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </Trazo>
  );
}

function IconoUsuario() {
  return (
    <Trazo>
      <circle cx="12" cy="8" r="5" />
      <path d="M20 21a8 8 0 0 0-16 0" />
    </Trazo>
  );
}
