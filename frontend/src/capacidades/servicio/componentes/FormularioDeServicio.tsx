import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useForm, useWatch, type UseFormRegisterReturn } from 'react-hook-form';
import { useNavigate } from 'react-router';

import { ErrorDeApi } from '../../../comun/api';
import {
  Boton,
  Entrada,
  IconoCheckCirculo,
  IconoSubida,
  IconoX,
} from '../../../comun/componentes/ui';
import estilos from '../../../comun/estilos/formulario.module.css';
import { negociacionVisible, precioVisible } from '../../../comun/precio';
import { subirImagenDeServicio } from '../api';
import {
  CAMPOS_DE_PRECIO,
  esquemaDeServicio,
  leerPrecio,
  type CamposDeServicio,
  type DatosValidadosDeServicio,
} from '../esquemas';
import {
  useActualizacionDeServicio,
  useCategoriasDeServicio,
  useCreacionDeServicio,
} from '../hooks/useServiciosPropios';
import { useEtiquetas } from '../hooks/useEtiquetas';
import propios from '../paginas/servicios.module.css';
import { RUTA_SERVICIOS } from '../rutas';
import type { CategoriaDeServicio, ServicioPropio } from '../tipos';
import CampoDeEtiquetas from './CampoDeEtiquetas';
import CamposDePrecio from './CamposDePrecio';
import IndicadorDePasos, { type PasoDePublicacion } from './IndicadorDePasos';

const MAXIMO_DE_DESCRIPCION = 3000;
const LARGO_DEL_EXTRACTO = 160;
const PISTA_DE_CATEGORIA = 'Si ningún oficio encaja, elegí «Otros» dentro de la categoría.';

/**
 * Formulario para crear o editar un servicio publicado.
 *
 * La publicación nueva es un asistente de cuatro pasos. La edición agrupa los
 * datos generales en una tarjeta: el prestador ya tiene el dato y solo ajusta
 * campos sueltos.
 *
 * La categoría principal solo filtra el selector de subcategoría, que es lo que se envía. La
 * secundaria es opcional, distinta de la principal y sin subcategoría.
 * El precio completo vive en `CamposDePrecio`, igual para publicar y para editar.
 */
export default function FormularioDeServicio({
  servicio,
  alCrear,
}: {
  servicio?: ServicioPropio;
  alCrear?: (creado: ServicioPropio) => void;
}) {
  if (servicio === undefined) {
    return <AsistenteDeNuevoServicio alCrear={alCrear} />;
  }

  // Otro servicio es otro formulario: no hereda lo que se eligió sin guardar en el anterior.
  return <FormularioDeEdicionDeServicio key={servicio.idServicioPublicado} servicio={servicio} />;
}

function AsistenteDeNuevoServicio({ alCrear }: { alCrear?: (creado: ServicioPropio) => void }) {
  const navegar = useNavigate();
  const categorias = useCategoriasDeServicio();
  const creacion = useCreacionDeServicio();
  const etiquetas = useEtiquetas();
  const [paso, setPaso] = useState<PasoDePublicacion>(1);
  const [idCategoria, setIdCategoria] = useState('');
  const [errorDeCategoria, setErrorDeCategoria] = useState<string | undefined>();
  const [fotos, setFotos] = useState<File[]>([]);
  const [errorDeFotos, setErrorDeFotos] = useState<string | undefined>();
  const [arrastrando, setArrastrando] = useState(false);
  const [subiendoFotos, setSubiendoFotos] = useState(false);
  const [servicioCreado, setServicioCreado] = useState<ServicioPropio | null>(null);
  const [fotosFallidas, setFotosFallidas] = useState(0);
  const entradaDeArchivoRef = useRef<HTMLInputElement>(null);

  const urlsPrevia = useMemo(() => fotos.map((f) => URL.createObjectURL(f)), [fotos]);

  useEffect(() => {
    return () => {
      urlsPrevia.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [urlsPrevia]);

  const formulario = useForm<CamposDeServicio, unknown, DatosValidadosDeServicio>({
    resolver: zodResolver(esquemaDeServicio),
    mode: 'onBlur',
    defaultValues: {
      nombre: '',
      descripcion: '',
      idSubcategoriaServicio: '',
      idCategoriaSecundaria: '',
      modalidadPrecio: '',
      precioReferencia: '',
      unidadPrecio: '',
      unidadPersonalizada: '',
      precioNegociable: false,
    },
  });
  const {
    register,
    getFieldState,
    getValues,
    handleSubmit,
    setError,
    setFocus,
    setValue,
    trigger,
    control,
    formState: { errors },
  } = formulario;

  // Sin esto el foco se queda en el botón que se acaba de usar, o se pierde en el documento:
  // cada paso nuevo lo recibe en su título, o en el campo que rechazó el servidor.
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const exitoRef = useRef<HTMLDivElement>(null);
  const falloRef = useRef<HTMLParagraphElement>(null);
  const pasoEnfocado = useRef<PasoDePublicacion>(1);
  const hayErrorDeEtiquetas = etiquetas.error !== undefined;
  useEffect(() => {
    if (pasoEnfocado.current === paso) {
      return;
    }
    pasoEnfocado.current = paso;
    const rechazado = (Object.keys(getValues()) as (keyof CamposDeServicio)[]).find(
      (campo) => pasoDeCampo(campo) === paso && getFieldState(campo).invalid
    );
    if (rechazado !== undefined) {
      setFocus(rechazado);
    } else if (paso !== 2 || !hayErrorDeEtiquetas) {
      tituloRef.current?.focus();
    }
  }, [paso, getFieldState, getValues, setFocus, hayErrorDeEtiquetas]);
  useEffect(() => {
    if (servicioCreado !== null) {
      exitoRef.current?.focus();
    }
  }, [servicioCreado]);

  const nombre = useWatch({ control, name: 'nombre' });
  const descripcion = useWatch({ control, name: 'descripcion' });
  const idSubcategoriaServicio = useWatch({ control, name: 'idSubcategoriaServicio' });
  const idCategoriaSecundaria = useWatch({ control, name: 'idCategoriaSecundaria' });
  const lecturaDelPrecio = leerPrecio(useWatch({ control }) as CamposDeServicio);

  const subcategorias = useMemo(() => {
    const lista = categorias.data ?? [];
    if (idCategoria === '') {
      return [];
    }
    return (
      lista.find((categoria) => String(categoria.idCategoriaServicio) === idCategoria)
        ?.subcategorias ?? []
    );
  }, [categorias.data, idCategoria]);

  const categoriaElegida = (categorias.data ?? []).find(
    (categoria) => String(categoria.idCategoriaServicio) === idCategoria
  );
  const secundariaElegida = (categorias.data ?? []).find(
    (categoria) => String(categoria.idCategoriaServicio) === idCategoriaSecundaria
  );
  const subcategoriaElegida = subcategorias.find(
    (subcategoria) => String(subcategoria.idSubcategoriaServicio) === idSubcategoriaServicio
  );

  function agregarArchivos(archivos: FileList | null) {
    if (!archivos || archivos.length === 0) {
      return;
    }
    setErrorDeFotos(undefined);
    const formatosValidos = ['image/jpeg', 'image/png', 'image/webp'];
    const nuevos: File[] = [];
    let errorDetectado: string | undefined;

    Array.from(archivos).forEach((archivo) => {
      if (!formatosValidos.includes(archivo.type)) {
        errorDetectado = 'Solo se admiten formatos JPEG, PNG o WebP.';
        return;
      }
      if (archivo.size > 5 * 1024 * 1024) {
        errorDetectado = 'Las imágenes no deben superar los 5 MB.';
        return;
      }
      nuevos.push(archivo);
    });

    if (errorDetectado && nuevos.length === 0) {
      setErrorDeFotos(errorDetectado);
      return;
    }
    if (errorDetectado) {
      setErrorDeFotos(errorDetectado);
    }
    setFotos((actuales) => [...actuales, ...nuevos]);
  }

  function quitarFoto(indice: number) {
    setFotos((actuales) => actuales.filter((_, i) => i !== indice));
  }

  const publicar = handleSubmit((campos) => {
    etiquetas.rechazar(undefined);
    creacion.mutate(
      { ...campos, etiquetas: etiquetas.cambiadas },
      {
        onSuccess: async (creado) => {
          if (fotos.length > 0) {
            setSubiendoFotos(true);
            let fallidas = 0;
            for (const foto of fotos) {
              try {
                await subirImagenDeServicio(creado.idServicioPublicado, foto, '');
              } catch {
                // El servicio ya existe: una foto rechazada no lo bloquea, pero se avisa.
                fallidas += 1;
              }
            }
            setFotosFallidas(fallidas);
            setSubiendoFotos(false);
          }
          setServicioCreado(creado);
        },
        onError: anotarErrores,
      }
    );

    function anotarErrores(fallo: Error) {
      if (!(fallo instanceof ErrorDeApi)) {
        return;
      }
      let destino: PasoDePublicacion | undefined;
      fallo.errores.forEach((error) => {
        if (error.campo === 'etiquetas') {
          etiquetas.rechazar(error.mensaje);
          destino = Math.min(destino ?? 2, 2) as PasoDePublicacion;
        } else if (esCampoDelFormulario(error.campo)) {
          setError(error.campo, { message: error.mensaje });
          const pasoDelCampo = pasoDeCampo(error.campo);
          if (destino === undefined || pasoDelCampo < destino) {
            destino = pasoDelCampo;
          }
        }
      });
      if (destino !== undefined) {
        setPaso(destino);
      }
    }
  });

  const fallo = creacion.error;
  const mensajeGeneral =
    fallo instanceof ErrorDeApi && fallo.errores.length === 0 ? fallo.message : null;

  useEffect(() => {
    if (mensajeGeneral !== null) {
      falloRef.current?.focus();
    }
  }, [mensajeGeneral]);

  async function avanzar() {
    const valido = await pasoActualEsValido();
    if (!valido) {
      return;
    }
    setPaso((actual) => (actual === 4 ? actual : ((actual + 1) as PasoDePublicacion)));
  }

  function retroceder() {
    setPaso((actual) => (actual === 1 ? actual : ((actual - 1) as PasoDePublicacion)));
  }

  async function pasoActualEsValido(): Promise<boolean> {
    if (paso === 1) {
      // Sin catálogo no hay clasificación que elegir: lo que falta es reintentar.
      if (categorias.data === undefined) {
        document.querySelector<HTMLElement>('#aviso-de-catalogo button')?.focus();
        return false;
      }
      const categoriaValida = idCategoria !== '';
      setErrorDeCategoria(categoriaValida ? undefined : 'Elige una categoría.');
      const nombreOk = await trigger('nombre', { shouldFocus: true });
      const subcategoriaOk = await trigger('idSubcategoriaServicio', {
        shouldFocus: nombreOk && categoriaValida,
      });
      if (nombreOk && !categoriaValida) {
        document.getElementById('categoria-servicio')?.focus();
      }
      return nombreOk && categoriaValida && subcategoriaOk;
    }
    if (paso === 2) {
      return trigger('descripcion', { shouldFocus: true });
    }
    if (paso === 3) {
      return trigger([...CAMPOS_DE_PRECIO], { shouldFocus: true });
    }
    return true;
  }

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (paso !== 4) {
      void avanzar();
      return;
    }
    if (servicioCreado !== null) {
      alCrear?.(servicioCreado);
      return;
    }
    void publicar();
  }

  const registroDeNombre = register('nombre');
  const registroDeDescripcion = register('descripcion');
  const registroDeSubcategoria = register('idSubcategoriaServicio');

  return (
    <form className={propios.formularioAsistente} onSubmit={alEnviar} noValidate>
      <IndicadorDePasos pasoActual={paso} />

      {mensajeGeneral !== null && (
        <p
          ref={falloRef}
          tabIndex={-1}
          className={`${estilos.aviso} ${estilos.avisoDeError}`}
          role="alert"
        >
          {mensajeGeneral}
        </p>
      )}

      {paso === 1 && (
        <div className={propios.cuerpoDePaso}>
          <h2 ref={tituloRef} tabIndex={-1} className={propios.tituloDePaso}>
            Información básica
          </h2>
          <AvisoDeCatalogo categorias={categorias} />
          <div className={propios.campoAsistente}>
            <label className={propios.etiquetaAsistente} htmlFor="nombre-servicio">
              Título del servicio
            </label>
            <Entrada
              id="nombre-servicio"
              type="text"
              maxLength={150}
              autoComplete="off"
              placeholder="Ej. Pintura de interiores y acabados"
              mensajeDeError={errors.nombre?.message}
              {...registroDeNombre}
            />
          </div>
          <div className={propios.filaDeSelectores}>
            <div className={propios.campoAsistente}>
              <label className={propios.etiquetaAsistente} htmlFor="categoria-servicio">
                Categoría
              </label>
              <select
                id="categoria-servicio"
                className={unirClases(
                  propios.selectAsistente,
                  errorDeCategoria !== undefined ? propios.selectConError : undefined
                )}
                value={idCategoria}
                aria-invalid={errorDeCategoria !== undefined}
                aria-describedby={
                  errorDeCategoria !== undefined
                    ? 'error-categoria-servicio'
                    : 'pista-categoria-servicio'
                }
                onChange={(evento) => {
                  setIdCategoria(evento.target.value);
                  setErrorDeCategoria(undefined);
                  setValue('idSubcategoriaServicio', '');
                  if (evento.target.value === idCategoriaSecundaria) {
                    setValue('idCategoriaSecundaria', '');
                  }
                }}
                disabled={categorias.data === undefined}
              >
                <option value="">Elige una categoría</option>
                {(categorias.data ?? []).map((categoria) => (
                  <option key={categoria.idCategoriaServicio} value={categoria.idCategoriaServicio}>
                    {categoria.nombre}
                  </option>
                ))}
              </select>
              <p className={propios.pistaAsistente} id="pista-categoria-servicio">
                {PISTA_DE_CATEGORIA}
              </p>
              {errorDeCategoria !== undefined && (
                <p className={propios.errorAsistente} id="error-categoria-servicio" role="alert">
                  {errorDeCategoria}
                </p>
              )}
            </div>
            <div className={propios.campoAsistente}>
              <label className={propios.etiquetaAsistente} htmlFor="subcategoria-servicio">
                Subcategoría
              </label>
              <select
                id="subcategoria-servicio"
                className={unirClases(
                  propios.selectAsistente,
                  errors.idSubcategoriaServicio !== undefined ? propios.selectConError : undefined
                )}
                aria-invalid={errors.idSubcategoriaServicio !== undefined}
                aria-describedby={
                  errors.idSubcategoriaServicio ? 'error-subcategoria-servicio' : undefined
                }
                disabled={idCategoria === '' || categorias.data === undefined}
                {...registroDeSubcategoria}
              >
                <option value="">Elige una subcategoría</option>
                {subcategorias.map((subcategoria) => (
                  <option
                    key={subcategoria.idSubcategoriaServicio}
                    value={subcategoria.idSubcategoriaServicio}
                  >
                    {subcategoria.nombre}
                  </option>
                ))}
              </select>
              {errors.idSubcategoriaServicio && (
                <p className={propios.errorAsistente} id="error-subcategoria-servicio" role="alert">
                  {errors.idSubcategoriaServicio.message}
                </p>
              )}
            </div>
          </div>
          <SelectorDeCategoriaSecundaria
            categorias={categorias.data ?? []}
            idPrincipal={idCategoria}
            error={errors.idCategoriaSecundaria?.message}
            registro={register('idCategoriaSecundaria')}
            deshabilitado={categorias.data === undefined}
          />
        </div>
      )}

      {paso === 2 && (
        <div className={propios.cuerpoDePaso}>
          <h2 ref={tituloRef} tabIndex={-1} className={propios.tituloDePaso}>
            Detalles
          </h2>
          <div className={propios.campoAsistente}>
            <div className={propios.cabeceraDeDescripcion}>
              <label className={propios.etiquetaAsistente} htmlFor="descripcion-servicio">
                Descripción
              </label>
              <span className={propios.contadorDeCaracteres} aria-live="polite">
                {descripcion.length}/{MAXIMO_DE_DESCRIPCION}
              </span>
            </div>
            <textarea
              id="descripcion-servicio"
              className={unirClases(
                propios.textareaAsistente,
                errors.descripcion !== undefined ? propios.textareaConError : undefined
              )}
              rows={4}
              maxLength={MAXIMO_DE_DESCRIPCION}
              aria-invalid={errors.descripcion !== undefined}
              aria-describedby={errors.descripcion ? 'error-descripcion-servicio' : undefined}
              {...registroDeDescripcion}
            />
            {errors.descripcion && (
              <p className={propios.errorAsistente} id="error-descripcion-servicio" role="alert">
                {errors.descripcion.message}
              </p>
            )}
          </div>

          <div className={propios.campoAsistente}>
            <label className={propios.etiquetaAsistente} htmlFor="fotos-servicio">
              Fotos del servicio
            </label>
            <input
              ref={entradaDeArchivoRef}
              id="fotos-servicio"
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              className={propios.entradaOculta}
              tabIndex={-1}
              onChange={(evento) => {
                agregarArchivos(evento.target.files);
                evento.target.value = '';
              }}
            />
            {/* La zona recibe el arrastre y el clic del ratón; el teclado usa solo «Explorar archivos». */}
            <div
              className={unirClases(
                propios.zonaDeSubida,
                arrastrando ? propios.zonaDeSubidaArrastrando : undefined
              )}
              onClick={() => entradaDeArchivoRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setArrastrando(true);
              }}
              onDragLeave={() => setArrastrando(false)}
              onDrop={(e) => {
                e.preventDefault();
                setArrastrando(false);
                agregarArchivos(e.dataTransfer.files);
              }}
            >
              <IconoSubida className={propios.iconoDeZona} />
              <p className={propios.tituloDeZona}>
                {fotos.length === 0 ? 'Subir fotos' : 'Agregar más fotos'}
              </p>
              <p className={propios.pistaDeZona}>
                Arrastra tus imágenes aquí o haz clic para buscarlas (JPEG, PNG o WebP, máx. 5 MB)
              </p>
              <Boton
                type="button"
                variante="contorno"
                className={propios.botonExaminar}
                onClick={(e) => {
                  e.stopPropagation();
                  entradaDeArchivoRef.current?.click();
                }}
              >
                Explorar archivos
              </Boton>
            </div>

            {errorDeFotos !== undefined && (
              <p className={propios.errorAsistente} role="alert">
                {errorDeFotos}
              </p>
            )}

            {fotos.length > 0 && (
              <div className={propios.galeriaPrevia}>
                <p className={propios.contadorFotos}>
                  {fotos.length} {fotos.length === 1 ? 'foto seleccionada' : 'fotos seleccionadas'}
                </p>
                <ul className={propios.listaDeMiniaturas}>
                  {fotos.map((foto, indice) => (
                    <li key={`${foto.name}-${indice}`} className={propios.itemDeMiniatura}>
                      <img
                        src={urlsPrevia[indice]}
                        alt={`Previsualización de ${foto.name}`}
                        className={propios.miniaturaFoto}
                      />
                      <div className={propios.detallesFoto}>
                        <span className={propios.nombreFoto}>{foto.name}</span>
                        <span className={propios.tamanoFoto}>
                          {(foto.size / (1024 * 1024)).toFixed(2)} MB
                        </span>
                      </div>
                      <button
                        type="button"
                        className={propios.botonQuitarFoto}
                        onClick={() => quitarFoto(indice)}
                        aria-label={`Quitar foto ${foto.name}`}
                        title="Quitar foto"
                      >
                        <IconoX />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <CampoDeEtiquetas edicion={etiquetas} />
        </div>
      )}

      {paso === 3 && (
        <div className={propios.cuerpoDePaso}>
          <h2 ref={tituloRef} tabIndex={-1} className={propios.tituloDePaso}>
            Precio
          </h2>
          <CamposDePrecio formulario={formulario} />
        </div>
      )}

      {paso === 4 && (
        <div className={propios.cuerpoDePaso}>
          <h2 ref={tituloRef} tabIndex={-1} className={propios.tituloDePaso}>
            Revisión y confirmación
          </h2>

          {servicioCreado !== null && (
            <div ref={exitoRef} tabIndex={-1} className={propios.avisoExito} role="status">
              <IconoCheckCirculo className={propios.iconoExito} />
              <div>
                <p className={propios.tituloExito}>
                  {fotos.length > 0 && fotosFallidas === 0
                    ? '¡Fotos subidas y servicio listo!'
                    : '¡Servicio listo para publicarse!'}
                </p>
                <p className={propios.detalleExito}>
                  Tu servicio «{servicioCreado.nombre}» quedó guardado como inactivo. Entrá en
                  «Administrar servicio» para revisarlo y activarlo.
                </p>
              </div>
            </div>
          )}

          {servicioCreado !== null && fotosFallidas > 0 && (
            <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
              {fotosFallidas === 1
                ? 'Una foto no se pudo guardar: puedes subirla desde la edición del servicio.'
                : `${fotosFallidas} fotos no se pudieron guardar: puedes subirlas desde la edición del servicio.`}
            </p>
          )}

          {servicioCreado !== null &&
            etiquetas.cambiadas !== undefined &&
            servicioCreado.etiquetas === undefined && (
              <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
                Tus etiquetas no se guardaron: agregalas desde la edición del servicio en unos
                minutos.
              </p>
            )}

          <div className={propios.resumen}>
            <div className={propios.filaDeResumen}>
              <p className={propios.etiquetaDeResumen}>Nombre</p>
              <p className={propios.valorDeResumen}>{textoOVacio(nombre)}</p>
            </div>
            <div className={propios.filaDeResumen}>
              <p className={propios.etiquetaDeResumen}>Categoría</p>
              <p className={propios.valorDeResumen}>
                {textoDeCategoria(categoriaElegida?.nombre, subcategoriaElegida?.nombre)}
              </p>
              {secundariaElegida !== undefined && (
                <p className={propios.pistaAsistente}>También en {secundariaElegida.nombre}</p>
              )}
            </div>
            <div className={propios.filaDeResumen}>
              <p className={propios.etiquetaDeResumen}>Precio</p>
              <p className={propios.valorDeResumen}>
                {'precio' in lecturaDelPrecio ? precioVisible(lecturaDelPrecio.precio) : '—'}
              </p>
              {'precio' in lecturaDelPrecio && (
                <p className={propios.pistaAsistente}>
                  {negociacionVisible(lecturaDelPrecio.precio)}
                </p>
              )}
            </div>
            <div className={propios.filaDeResumen}>
              <p className={propios.etiquetaDeResumen}>Descripción</p>
              <p className={propios.extractoDeResumen}>{extracto(descripcion)}</p>
            </div>
            {etiquetas.lista.length > 0 && (
              <div className={propios.filaDeResumen}>
                <p className={propios.etiquetaDeResumen}>Etiquetas</p>
                <p className={propios.valorDeResumen}>
                  {(servicioCreado?.etiquetas?.map(({ texto }) => texto) ?? etiquetas.lista).join(
                    ', '
                  )}
                </p>
              </div>
            )}
            {etiquetas.borrador.trim() !== '' && servicioCreado === null && (
              <div className={propios.filaDeResumen}>
                <p className={propios.pistaAsistente}>
                  «{etiquetas.borrador.trim()}» quedó escrita sin agregar a tus etiquetas.{' '}
                  {etiquetas.error}
                </p>
                <Boton
                  type="button"
                  variante="contorno"
                  onClick={() => {
                    if (etiquetas.agregar(etiquetas.borrador)) {
                      // El botón desaparece al usarlo.
                      tituloRef.current?.focus();
                    }
                  }}
                >
                  Agregar etiqueta
                </Boton>
              </div>
            )}
            <div className={propios.filaDeResumen}>
              <p className={propios.etiquetaDeResumen}>Fotos</p>
              {fotos.length > 0 ? (
                <div className={propios.resumenFotos}>
                  <p className={propios.valorDeResumen}>
                    {fotos.length}{' '}
                    {fotos.length === 1 ? 'foto lista para subir' : 'fotos listas para subir'}
                  </p>
                  <div className={propios.miniaturasResumen}>
                    {fotos.map((_, idx) => (
                      <img
                        key={idx}
                        className={propios.miniaturaResumen}
                        src={urlsPrevia[idx]}
                        alt={`Miniatura ${idx + 1}`}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <p className={propios.valorDeResumen}>Sin fotos (podrás subirlas después)</p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className={propios.navegacionAsistente}>
        {paso === 1 ? (
          <Boton variante="contorno" onClick={() => navegar(RUTA_SERVICIOS)}>
            Cancelar
          </Boton>
        ) : (
          <Boton
            variante="contorno"
            onClick={servicioCreado !== null ? () => navegar(RUTA_SERVICIOS) : retroceder}
          >
            {servicioCreado !== null ? 'Mis servicios' : 'Atrás'}
          </Boton>
        )}
        {/* Cada acción es un botón distinto: si React reutilizara el nodo, el clic en
            «Siguiente» llegaría a un botón ya convertido en `submit` y publicaría solo. */}
        {paso < 4 ? (
          <Boton key="siguiente" variante="primario" onClick={() => void avanzar()}>
            Siguiente
          </Boton>
        ) : servicioCreado === null ? (
          <Boton
            key="publicar"
            variante="primario"
            type="submit"
            disabled={creacion.isPending || subiendoFotos}
          >
            {subiendoFotos
              ? 'Subiendo fotos…'
              : creacion.isPending
                ? 'Publicando…'
                : 'Publicar servicio'}
          </Boton>
        ) : (
          <Boton
            key="administrar"
            variante="primario"
            type="button"
            onClick={() => alCrear?.(servicioCreado)}
          >
            Administrar servicio
          </Boton>
        )}
      </div>
    </form>
  );
}

function FormularioDeEdicionDeServicio({ servicio }: { servicio: ServicioPropio }) {
  const categorias = useCategoriasDeServicio();
  const actualizacion = useActualizacionDeServicio();
  const etiquetas = useEtiquetas(servicio.etiquetas);
  const [etiquetasSinGuardar, setEtiquetasSinGuardar] = useState(false);

  const formulario = useForm<CamposDeServicio, unknown, DatosValidadosDeServicio>({
    resolver: zodResolver(esquemaDeServicio),
    mode: 'onBlur',
    defaultValues: {
      nombre: servicio.nombre,
      descripcion: servicio.descripcion,
      idSubcategoriaServicio: String(servicio.idSubcategoriaServicio),
      idCategoriaSecundaria: String(servicio.idCategoriaSecundaria ?? ''),
      modalidadPrecio: servicio.modalidadPrecio,
      precioReferencia: servicio.precioReferencia === null ? '' : String(servicio.precioReferencia),
      unidadPrecio: servicio.unidadPrecio ?? '',
      unidadPersonalizada: servicio.unidadPersonalizada ?? '',
      precioNegociable:
        servicio.modalidadPrecio !== 'A_CONVENIR' && servicio.precioNegociable === true,
    },
  });
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    setValue,
    control,
    formState: { errors },
  } = formulario;

  const descripcion = useWatch({ control, name: 'descripcion' }) ?? '';
  // La categoría elegida vale mientras no cambie la guardada. Si cambia, se descarta en el mismo
  // render: aunque después vuelva a la anterior, la elección vieja no reaparece.
  const [categoria, setCategoria] = useState({
    guardada: servicio.idCategoriaServicio,
    id: String(servicio.idCategoriaServicio),
  });
  if (categoria.guardada !== servicio.idCategoriaServicio) {
    setCategoria({
      guardada: servicio.idCategoriaServicio,
      id: String(servicio.idCategoriaServicio),
    });
  }
  const idCategoria = categoria.id;
  const idCategoriaSecundaria = useWatch({ control, name: 'idCategoriaSecundaria' });

  const subcategorias = useMemo(() => {
    const lista = categorias.data ?? [];
    return (
      lista.find((categoria) => String(categoria.idCategoriaServicio) === idCategoria)
        ?.subcategorias ?? []
    );
  }, [categorias.data, idCategoria]);

  // El <select> nativo pierde el valor si las opciones todavía no existen. Cuando llega el
  // catálogo se aplica lo guardado, y después solo si lo guardado cambia: una recarga por activar
  // o por las imágenes no puede pisar lo que se eligió sin guardar.
  const hayCatalogo = categorias.data !== undefined;
  useEffect(() => {
    if (hayCatalogo) {
      setValue('idSubcategoriaServicio', String(servicio.idSubcategoriaServicio));
    }
  }, [hayCatalogo, servicio.idSubcategoriaServicio, setValue]);
  useEffect(() => {
    if (hayCatalogo) {
      setValue('idCategoriaSecundaria', String(servicio.idCategoriaSecundaria ?? ''));
    }
  }, [hayCatalogo, servicio.idCategoriaSecundaria, setValue]);

  const enviar = handleSubmit((campos) => {
    // Los identificadores guardados sobreviven aunque su opción no esté en pantalla: solo se
    // envían si el catálogo cargado los muestra.
    if (categorias.data === undefined) {
      return;
    }
    const oculto = campoDeClasificacionOculto(categorias.data, idCategoria, campos);
    if (oculto !== null) {
      setError(oculto, { message: 'Esa opción ya no está disponible: elegí otra.' });
      setFocus(oculto);
      return;
    }

    const enviadas = etiquetas.cambiadas;
    etiquetas.rechazar(undefined);
    actualizacion.mutate(
      {
        idServicio: servicio.idServicioPublicado,
        datos: { ...campos, etiquetas: enviadas },
      },
      {
        onError: anotarErrores,
        onSuccess: (guardado) => {
          // Una API anterior a las etiquetas las ignora: no se puede decir que quedaron guardadas.
          const ignoradas = enviadas !== undefined && guardado.etiquetas === undefined;
          setEtiquetasSinGuardar(ignoradas);
          if (enviadas !== undefined && !ignoradas) {
            etiquetas.aceptar(enviadas);
          }
        },
      }
    );

    function anotarErrores(fallo: Error) {
      if (fallo instanceof ErrorDeApi) {
        fallo.errores.forEach((error) => {
          if (error.campo === 'etiquetas') {
            etiquetas.rechazar(error.mensaje);
          } else if (esCampoDelFormulario(error.campo)) {
            setError(error.campo, { message: error.mensaje }, { shouldFocus: true });
          }
        });
      }
    }
  });

  const fallo = actualizacion.error;
  const mensajeGeneral =
    fallo instanceof ErrorDeApi && fallo.errores.length === 0 ? fallo.message : null;

  const registroDeNombre = register('nombre');
  const registroDeDescripcion = register('descripcion');
  const registroDeSubcategoria = register('idSubcategoriaServicio');

  return (
    <section className={propios.tarjetaDeEdicion} aria-labelledby="titulo-datos-del-servicio">
      <h2 className={propios.tituloDeTarjetaEdicion} id="titulo-datos-del-servicio">
        Datos generales
      </h2>

      {mensajeGeneral !== null && (
        <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
          {mensajeGeneral}
        </p>
      )}

      {actualizacion.isSuccess && (
        <p className={estilos.aviso} role="status">
          {etiquetasSinGuardar
            ? 'Guardamos los demás cambios, pero las etiquetas no. Probá de nuevo en unos minutos.'
            : 'Los cambios se guardaron.'}
        </p>
      )}

      <AvisoDeCatalogo categorias={categorias} />

      <form className={propios.formularioDeEdicion} onSubmit={enviar} noValidate>
        <div className={propios.campoAsistente}>
          <label className={propios.etiquetaAsistente} htmlFor="nombre-servicio">
            Nombre del servicio
          </label>
          <Entrada
            id="nombre-servicio"
            type="text"
            maxLength={150}
            autoComplete="off"
            mensajeDeError={errors.nombre?.message}
            {...registroDeNombre}
          />
        </div>

        <div className={propios.filaDeSelectores}>
          <div className={propios.campoAsistente}>
            <label className={propios.etiquetaAsistente} htmlFor="categoria-servicio">
              Categoría
            </label>
            <select
              id="categoria-servicio"
              className={propios.selectAsistente}
              value={idCategoria}
              onChange={(evento) => {
                setCategoria({ guardada: servicio.idCategoriaServicio, id: evento.target.value });
                // Una subcategoría de la categoría anterior ya no es válida.
                setValue('idSubcategoriaServicio', '');
                if (evento.target.value === idCategoriaSecundaria) {
                  setValue('idCategoriaSecundaria', '');
                }
              }}
              disabled={categorias.data === undefined}
            >
              {categorias.data?.every(
                (categoria) => String(categoria.idCategoriaServicio) !== idCategoria
              ) && <option value={idCategoria}>Elige una categoría</option>}
              {(categorias.data ?? []).map((categoria) => (
                <option key={categoria.idCategoriaServicio} value={categoria.idCategoriaServicio}>
                  {categoria.nombre}
                </option>
              ))}
            </select>
            <p className={propios.pistaAsistente}>{PISTA_DE_CATEGORIA}</p>
          </div>
          <div className={propios.campoAsistente}>
            <label className={propios.etiquetaAsistente} htmlFor="subcategoria-servicio">
              Subcategoría
            </label>
            <select
              id="subcategoria-servicio"
              className={unirClases(
                propios.selectAsistente,
                errors.idSubcategoriaServicio !== undefined ? propios.selectConError : undefined
              )}
              aria-invalid={errors.idSubcategoriaServicio !== undefined}
              aria-describedby={
                errors.idSubcategoriaServicio ? 'error-subcategoria-servicio' : undefined
              }
              {...registroDeSubcategoria}
              disabled={categorias.data === undefined}
            >
              <option value="">Elige una subcategoría</option>
              {subcategorias.map((subcategoria) => (
                <option
                  key={subcategoria.idSubcategoriaServicio}
                  value={subcategoria.idSubcategoriaServicio}
                >
                  {subcategoria.nombre}
                </option>
              ))}
            </select>
            {errors.idSubcategoriaServicio && (
              <p className={propios.errorAsistente} id="error-subcategoria-servicio" role="alert">
                {errors.idSubcategoriaServicio.message}
              </p>
            )}
          </div>
        </div>

        <SelectorDeCategoriaSecundaria
          categorias={categorias.data ?? []}
          idPrincipal={idCategoria}
          error={errors.idCategoriaSecundaria?.message}
          registro={register('idCategoriaSecundaria')}
          deshabilitado={categorias.data === undefined}
        />

        <CamposDePrecio
          formulario={formulario}
          importeAnterior={
            servicio.modalidadPrecio === 'REFERENCIA'
              ? (servicio.precioReferencia ?? undefined)
              : undefined
          }
        />

        <div className={propios.campoAsistente}>
          <div className={propios.cabeceraDeDescripcion}>
            <label className={propios.etiquetaAsistente} htmlFor="descripcion-servicio">
              Descripción detallada
            </label>
            <span className={propios.contadorDeCaracteres} aria-live="polite">
              {descripcion.length}/{MAXIMO_DE_DESCRIPCION}
            </span>
          </div>
          <textarea
            id="descripcion-servicio"
            className={unirClases(
              propios.textareaAsistente,
              errors.descripcion !== undefined ? propios.textareaConError : undefined
            )}
            rows={6}
            maxLength={MAXIMO_DE_DESCRIPCION}
            aria-invalid={errors.descripcion !== undefined}
            aria-describedby={errors.descripcion ? 'error-descripcion-servicio' : undefined}
            {...registroDeDescripcion}
          />
          {errors.descripcion && (
            <p className={propios.errorAsistente} id="error-descripcion-servicio" role="alert">
              {errors.descripcion.message}
            </p>
          )}
        </div>

        <CampoDeEtiquetas edicion={etiquetas} />

        <div className={propios.accionesALaDerecha}>
          <Boton
            variante="primario"
            type="submit"
            disabled={actualizacion.isPending || categorias.data === undefined}
          >
            {actualizacion.isPending ? 'Guardando…' : 'Guardar cambios generales'}
          </Boton>
        </div>
      </form>
    </section>
  );
}

const CAMPOS_DEL_FORMULARIO: readonly string[] = [
  'nombre',
  'descripcion',
  'idSubcategoriaServicio',
  'idCategoriaSecundaria',
  ...CAMPOS_DE_PRECIO,
];

function esCampoDelFormulario(campo: string): campo is keyof CamposDeServicio {
  return CAMPOS_DEL_FORMULARIO.includes(campo);
}

function pasoDeCampo(campo: keyof CamposDeServicio): PasoDePublicacion {
  if (campo === 'descripcion') {
    return 2;
  }
  return (CAMPOS_DE_PRECIO as readonly string[]).includes(campo) ? 3 : 1;
}

function SelectorDeCategoriaSecundaria({
  categorias,
  idPrincipal,
  error,
  registro,
  deshabilitado,
}: {
  categorias: CategoriaDeServicio[];
  idPrincipal: string;
  error: string | undefined;
  registro: UseFormRegisterReturn;
  deshabilitado: boolean;
}) {
  return (
    <div className={propios.campoAsistente}>
      <label className={propios.etiquetaAsistente} htmlFor="categoria-secundaria">
        Categoría secundaria (opcional)
      </label>
      <select
        id="categoria-secundaria"
        className={propios.selectAsistente}
        aria-invalid={error !== undefined}
        aria-describedby="pista-categoria-secundaria"
        {...registro}
        disabled={deshabilitado}
      >
        <option value="">Ninguna</option>
        {categorias
          .filter((categoria) => String(categoria.idCategoriaServicio) !== idPrincipal)
          .map((categoria) => (
            <option key={categoria.idCategoriaServicio} value={categoria.idCategoriaServicio}>
              {categoria.nombre}
            </option>
          ))}
      </select>
      <p
        className={error === undefined ? propios.pistaAsistente : propios.errorAsistente}
        id="pista-categoria-secundaria"
      >
        {error ?? 'Tu servicio también aparecerá al explorar esa categoría.'}
      </p>
    </div>
  );
}

/**
 * Fallo al cargar el catálogo, con reintento. El resto del formulario no se desmonta, así que
 * el borrador se conserva.
 */
function AvisoDeCatalogo({
  categorias,
}: {
  categorias: ReturnType<typeof useCategoriasDeServicio>;
}) {
  const reintentado = useRef(false);
  const hayCatalogo = categorias.data !== undefined;

  // El botón desaparece al recuperarse: el foco sigue en lo que ahora se puede elegir.
  useEffect(() => {
    if (hayCatalogo && reintentado.current) {
      reintentado.current = false;
      document.getElementById('categoria-servicio')?.focus();
    }
  }, [hayCatalogo]);

  if (hayCatalogo || categorias.errorUpdateCount === 0) {
    return null;
  }

  return (
    <div className={`${estilos.aviso} ${estilos.avisoDeError}`} id="aviso-de-catalogo" role="alert">
      <p>
        No pudimos cargar las categorías. Lo que escribiste sigue acá: reintentá para elegir la
        clasificación.
      </p>
      {/* `aria-disabled` y no `disabled`: el botón conserva el foco mientras reintenta. */}
      <Boton
        variante="contorno"
        aria-disabled={categorias.isFetching}
        onClick={() => {
          if (!categorias.isFetching) {
            reintentado.current = true;
            void categorias.refetch();
          }
        }}
      >
        {categorias.isFetching ? 'Reintentando…' : 'Reintentar'}
      </Boton>
    </div>
  );
}

function campoDeClasificacionOculto(
  categorias: CategoriaDeServicio[],
  idPrincipal: string,
  { idSubcategoriaServicio, idCategoriaSecundaria }: DatosValidadosDeServicio
): 'idSubcategoriaServicio' | 'idCategoriaSecundaria' | null {
  const esLa = (id: string) => (categoria: CategoriaDeServicio) =>
    String(categoria.idCategoriaServicio) === id;
  const subcategoriaVisible = categorias
    .find(esLa(idPrincipal))
    ?.subcategorias.some(
      (subcategoria) =>
        String(subcategoria.idSubcategoriaServicio) === String(idSubcategoriaServicio)
    );
  if (!subcategoriaVisible) {
    return 'idSubcategoriaServicio';
  }
  const secundaria = String(idCategoriaSecundaria ?? '');
  if (secundaria !== '' && (secundaria === idPrincipal || !categorias.some(esLa(secundaria)))) {
    return 'idCategoriaSecundaria';
  }
  return null;
}

function textoOVacio(valor: string): string {
  const recortado = valor.trim();
  return recortado === '' ? '—' : recortado;
}

function textoDeCategoria(categoria: string | undefined, subcategoria: string | undefined): string {
  if (categoria !== undefined && subcategoria !== undefined) {
    return `${categoria} · ${subcategoria}`;
  }
  return subcategoria ?? categoria ?? '—';
}

function extracto(texto: string): string {
  const recortado = texto.trim();
  if (recortado === '') {
    return '—';
  }
  if (recortado.length <= LARGO_DEL_EXTRACTO) {
    return recortado;
  }
  return `${recortado.slice(0, LARGO_DEL_EXTRACTO).trimEnd()}…`;
}

function unirClases(...partes: Array<string | undefined>): string {
  return partes.filter((parte) => parte !== undefined && parte !== '').join(' ');
}
