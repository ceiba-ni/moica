import { useEffect, useLayoutEffect, useRef, useState, type RefObject, type SVGProps } from 'react';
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
import FiltrosPublicos from '../componentes/FiltrosPublicos';
import filtrosCss from '../componentes/filtros.module.css';
import ResultadosDeBusqueda from '../componentes/ResultadosDeBusqueda';
import { useDepartamentosPublicos, useServiciosPublicos } from '../hooks/useBusquedaPublica';
import { ORDENES, ordenHabitual, ordenVigente, topeDePrecio } from '../presentacion';
import { RUTA_EXPLORAR, rutaDeEtiqueta } from '../rutas';
import type { FiltrosDeBusqueda, OrdenDeBusqueda } from '../tipos';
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
  const texto = params.get('texto') ?? '';
  const orden = ordenVigente({ texto, orden: params.get('orden') as OrdenDeBusqueda });
  const pagina = params.get('pagina') ?? '';
  return {
    texto,
    idCategoria: params.get('idCategoria') ?? '',
    idSubcategoria: params.get('idSubcategoria') ?? '',
    idMunicipio: params.get('idMunicipio') ?? '',
    precioMaximo: String(topeDePrecio(params.get('precioMaximo') ?? '') ?? ''),
    etiqueta: (params.get('etiqueta') ?? '').trim(),
    orden: orden === ordenHabitual(texto) ? undefined : orden,
    pagina: /^[1-9]\d{0,5}$/.test(pagina) ? Number(pagina) : 1,
  };
}

/** Sin la página: todo lo que cambia lo que se busca o su orden vuelve a la primera. */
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
  const orden = ordenVigente(filtros);
  if (orden !== ordenHabitual(texto)) {
    parametros.orden = orden;
  }
  return parametros;
}

/**
 * Cuánto medía la lista en cada entrada del historial. Al volver se reserva ese alto hasta
 * tener la respuesta, y el navegador puede devolver a la persona adonde estaba sin que se conserve
 * ni se muestre ningún resultado anterior.
 */
const altosVistos = new Map<string, number>();

/** Cuánto se ve de un elemento en la ventana, sin contar lo que tapa la barra fija de arriba. */
function altoALaVista(elemento: Element, tapado: number): number {
  const { top, bottom } = elemento.getBoundingClientRect();
  return Math.min(bottom, window.innerHeight) - Math.max(top, tapado);
}

/**
 * La lista recuperada vuelve al lugar donde estaba, y ahí tiene que seguir el foco: en el título si
 * se ve y, si no, en el enlace que más se ve, casi siempre una tarjeta. En un título fuera de la
 * vista, la siguiente tabulación devolvería la página al comienzo.
 */
function enfocarLoQueSeVe(
  principal: HTMLElement | null,
  titulo: HTMLElement | null,
  campo: HTMLElement | null
) {
  const tapado = campo?.closest('header')?.getBoundingClientRect().bottom ?? 0;
  let destino = titulo;
  let mayor = 0;
  if (titulo && altoALaVista(titulo, tapado) < titulo.offsetHeight) {
    for (const enlace of principal?.querySelectorAll('a') ?? []) {
      const alto = altoALaVista(enlace, tapado);
      if (alto > mayor) {
        destino = enlace;
        mayor = alto;
      }
    }
  }
  // Si no se ve ninguno, se va hasta el título.
  destino?.focus({ preventScroll: mayor > 0 });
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
  // Lo de antes de entrar no vale, ni mientras se pregunta ni si falla: puede haber dejado de ser
  // público.
  const { isFetchedAfterMount: respondida, isError, isFetching } = resultados;
  const vigentes = respondida && !isError ? resultados.data : undefined;
  const buscando = vigentes === undefined && (!respondida || isFetching);

  // La URL manda al navegar (atrás/adelante o un enlace con query). Ajustar el
  // borrador durante el render evita un effect con setState.
  if (serialVisto !== serialDeUrl) {
    setSerialVisto(serialDeUrl);
    setBorrador(aplicados);
  }

  const tope = topeDePrecio(aplicados.precioMaximo);
  // Un tope que no se puede comparar sale de la dirección, que así dice lo que se aplica. El aviso
  // viaja con esa entrada del historial y se va con la próxima búsqueda.
  const topeInvalido = tope === null && (parametros.get('precioMaximo') ?? '') !== '';
  const { key: entrada, state: estadoDeEntrada } = useLocation();
  const topeDescartado = estadoDeEntrada?.topeDescartado === true;
  useEffect(() => {
    if (topeInvalido) {
      const limpios = new URLSearchParams(serialDeUrl);
      limpios.delete('precioMaximo');
      setParametros(limpios, { replace: true, state: { topeDescartado: true } });
    }
  }, [topeInvalido, serialDeUrl, setParametros]);

  const principalRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (vigentes !== undefined && principalRef.current) {
      altosVistos.set(entrada, principalRef.current.offsetHeight);
    }
  }, [vigentes, entrada]);
  const sinTotalComparable = vigentes?.sinTotalComparable ?? 0;

  function aplicar(siguientes?: FiltrosDeBusqueda) {
    const destino = siguientes ?? borrador;
    setBorrador(destino);
    setParametros(parametrosDesdeFiltros(destino), { replace: true });
  }

  const texto = aplicados.texto.trim();
  const orden = ordenVigente(aplicados);
  const filtrosActivos = Object.keys(
    parametrosDesdeFiltros({ ...aplicados, orden: undefined })
  ).length;
  const tituloRef = useRef<HTMLHeadingElement>(null);

  /** Lo que se pulsó desaparece con los resultados anteriores: el foco pasa a su título. */
  function irAlTitulo() {
    tituloRef.current?.focus();
  }

  const fallo = isError && !buscando;
  const error = resultados.error instanceof ErrorDeApi ? resultados.error : null;
  // Lo que la API no admite tampoco lo admitirá después: hay que cambiarlo, no reintentarlo.
  const noAdmitido = error?.estado === 400;
  const textoNoAdmitido = fallo && noAdmitido && error.errores[0]?.campo === 'texto';
  const avisoRef = useRef<HTMLParagraphElement>(null);
  const esperaRef = useRef<HTMLParagraphElement>(null);
  const recuperando = useRef(false);
  const campoRef = useRef<HTMLInputElement>(null);

  // Al volver, o si lo pulsado desapareció, el foco no está en ningún control y la siguiente
  // tabulación empezaría en el logotipo. A quien ya está en otro control no se le quita.
  useEffect(() => {
    const enfocado = document.activeElement;
    const libre = enfocado === document.body || enfocado === tituloRef.current;
    if (fallo) {
      recuperando.current = false;
      if (libre) {
        avisoRef.current?.focus({ preventScroll: true });
      }
    } else if (recuperando.current && buscando) {
      if (libre) {
        esperaRef.current?.focus({ preventScroll: true });
      }
    } else if (recuperando.current) {
      recuperando.current = false;
      if (libre) {
        enfocarLoQueSeVe(principalRef.current, tituloRef.current, campoRef.current);
      }
    }
  }, [fallo, buscando]);

  function reintentar() {
    recuperando.current = true;
    void resultados.refetch();
  }

  function quitarFiltro(cambio: Partial<FiltrosDeBusqueda>) {
    aplicar({ ...aplicados, ...cambio });
    irAlTitulo();
  }

  function rutaDePagina(pagina: number): string {
    const destino = new URLSearchParams(serialDeUrl);
    destino.delete('pagina');
    if (pagina > 1) {
      destino.set('pagina', String(pagina));
    }
    return `?${destino}`;
  }

  return (
    <div className={propios.paginaExplorar}>
      <BarraDeExploracion
        filtros={borrador}
        onCambiar={setBorrador}
        onAplicar={(siguientes) => aplicar(siguientes)}
        campoRef={campoRef}
        idDelError={textoNoAdmitido ? 'aviso-de-busqueda' : undefined}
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

        <main
          ref={principalRef}
          className={propios.principalExplorar}
          style={vigentes === undefined ? { minHeight: altosVistos.get(entrada) } : undefined}
        >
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
            {vigentes !== undefined && vigentes.etiquetasRelacionadas.length > 0 && (
              <nav className={propios.relacionadas} aria-labelledby="titulo-relacionadas">
                <span id="titulo-relacionadas">Etiquetas relacionadas</span>
                <ul className={propios.filtrosActivos}>
                  {vigentes.etiquetasRelacionadas.map((etiqueta) => (
                    <li key={etiqueta}>
                      <Link
                        className={propios.enlaceDeEtiqueta}
                        to={rutaDeEtiqueta(etiqueta, serialDeUrl)}
                        onClick={irAlTitulo}
                      >
                        {etiqueta}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
            {tope !== null && sinTotalComparable > 0 && (
              <p className={propios.estado} role="status">
                Fuera de la comparación:{' '}
                {sinTotalComparable === 1 ? '1 servicio' : `${sinTotalComparable} servicios`} sin
                precio fijo por trabajo (mínimos, tarifas, referencias o a convenir).{' '}
                <button
                  className={propios.reintentar}
                  type="button"
                  onClick={() => quitarFiltro({ precioMaximo: '' })}
                >
                  Quitar el tope
                </button>
              </p>
            )}
            <div className={propios.orden}>
              <label htmlFor="orden-de-resultados">Ordenar por</label>
              <select
                id="orden-de-resultados"
                className={filtrosCss.desplegable}
                value={orden}
                aria-describedby={orden === 'CALIFICACION' ? 'pista-del-orden' : undefined}
                onChange={(evento) =>
                  aplicar({ ...aplicados, orden: evento.target.value as OrdenDeBusqueda })
                }
              >
                {ORDENES.filter(({ valor }) => valor !== 'RELEVANCIA' || texto !== '').map(
                  ({ valor, texto: nombre }) => (
                    <option key={valor} value={valor}>
                      {nombre}
                    </option>
                  )
                )}
              </select>
              {orden === 'CALIFICACION' && (
                <p className={propios.estado} id="pista-del-orden">
                  También cuenta cuántas calificaciones tiene cada prestador.
                </p>
              )}
            </div>
          </header>

          {buscando && (
            <p
              ref={esperaRef}
              tabIndex={-1}
              className={`${propios.estado} ${propios.aLaVista}`}
              role="status"
            >
              Buscando servicios…
            </p>
          )}

          {fallo && (
            <p
              ref={avisoRef}
              id="aviso-de-busqueda"
              tabIndex={-1}
              className={`${propios.aviso} ${propios.avisoDeError} ${propios.aLaVista}`}
              role="alert"
            >
              {error === null
                ? 'No pudimos cargar los servicios.'
                : (error.errores[0]?.mensaje ?? error.message)}{' '}
              {!noAdmitido && (
                <button className={propios.reintentar} type="button" onClick={reintentar}>
                  Reintentar
                </button>
              )}
              {textoNoAdmitido && (
                <button
                  className={propios.reintentar}
                  type="button"
                  onClick={() => campoRef.current?.focus()}
                >
                  Editar la búsqueda
                </button>
              )}
            </p>
          )}

          {vigentes !== undefined && (
            <ResultadosDeBusqueda
              resultado={vigentes}
              hayTexto={texto !== ''}
              vacio={
                <>
                  {aplicados.etiqueta
                    ? `No hay servicios con la etiqueta «${aplicados.etiqueta}»${filtrosActivos > 1 ? ' y esos filtros. Probá quitar alguno.' : '.'}`
                    : filtrosActivos === 0
                      ? 'Todavía no hay servicios publicados.'
                      : `No hay servicios que coincidan con esos filtros. Probá ${texto === '' ? 'otra combinación' : 'con menos palabras o quitá algún filtro'}.`}{' '}
                  {filtrosActivos > 0 && (
                    <Link className={propios.reintentar} to={RUTA_EXPLORAR} onClick={irAlTitulo}>
                      Ver todos los servicios
                    </Link>
                  )}
                </>
              }
              rutaDePagina={rutaDePagina}
              onCambiarDePagina={irAlTitulo}
            />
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
  campoRef,
  idDelError,
}: {
  filtros: FiltrosDeBusqueda;
  onCambiar: (filtros: FiltrosDeBusqueda) => void;
  onAplicar: (siguientes?: FiltrosDeBusqueda) => void;
  campoRef: RefObject<HTMLInputElement | null>;
  /** El aviso que explica por qué no se admite el texto, si lo hay. */
  idDelError: string | undefined;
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
            ref={campoRef}
            aria-describedby={idDelError}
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
