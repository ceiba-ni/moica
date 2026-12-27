import { useEffect, useRef, useState, type KeyboardEvent } from 'react';

import { Boton, Entrada, IconoX } from '../../../comun/componentes/ui';
import { useSugerenciasDeEtiquetas, type EdicionDeEtiquetas } from '../hooks/useEtiquetas';
import propios from './campoDeEtiquetas.module.css';

const ID_DE_ENTRADA = 'etiqueta-nueva';

/**
 * Hasta cinco etiquetas opcionales, en un bloque plegado.
 *
 * Solo una acción explícita agrega lo escrito: Enter, «Agregar» o elegir una sugerencia. Salir del
 * campo lo deja como borrador. Las sugerencias ayudan, pero ni su ausencia ni su fallo impiden
 * agregar un término nuevo.
 */
export default function CampoDeEtiquetas({ edicion }: { edicion: EdicionDeEtiquetas }) {
  const { lista, borrador, error, guardadas } = edicion;
  const [abierto, setAbierto] = useState(lista.length > 0 || borrador !== '');
  const [listaAbierta, setListaAbierta] = useState(false);
  const [activa, setActiva] = useState<string | null>(null);
  const entradaRef = useRef<HTMLInputElement>(null);
  const etiquetasRef = useRef<HTMLUListElement>(null);
  const opcionActivaRef = useRef<HTMLLIElement>(null);
  const porEnfocar = useRef<number | null>(null);

  const hayBorrador = borrador.trim() !== '' && error === undefined;
  const sugerencias = useSugerenciasDeEtiquetas(borrador, listaAbierta && !edicion.completa).filter(
    (sugerencia) => !edicion.yaCuenta(sugerencia)
  );
  const seVenSugerencias = sugerencias.length > 0;
  const posicionActiva = activa === null ? -1 : sugerencias.indexOf(activa);
  const elegida = posicionActiva === -1 ? undefined : activa;

  // Al quitar una, el botón pulsado desaparece: el foco pasa a la siguiente o a la entrada.
  useEffect(() => {
    if (porEnfocar.current === null) {
      return;
    }
    const botones = etiquetasRef.current?.querySelectorAll('button') ?? [];
    const destino = botones[Math.min(porEnfocar.current, botones.length - 1)];
    porEnfocar.current = null;
    (destino ?? entradaRef.current)?.focus();
  }, [lista]);

  // Un rechazo del servidor puede llegar con el bloque plegado y el foco en «Guardar».
  useEffect(() => {
    if (error !== undefined) {
      entradaRef.current?.focus();
    }
  }, [error]);

  // El foco sigue en la entrada, así que el navegador no desplaza la lista por su cuenta.
  useEffect(() => {
    opcionActivaRef.current?.scrollIntoView({ block: 'nearest' });
  }, [elegida]);

  function agregar(texto: string) {
    edicion.agregar(texto);
    setListaAbierta(false);
    setActiva(null);
    entradaRef.current?.focus();
  }

  function alTeclear(evento: KeyboardEvent<HTMLInputElement>) {
    // Enter y las flechas de un teclado que compone caracteres son suyos.
    if (evento.nativeEvent.isComposing) {
      return;
    }
    if (evento.key === 'Enter') {
      // Nunca envía el formulario: aquí Enter solo agrega.
      evento.preventDefault();
      agregar(elegida ?? borrador);
    } else if (evento.key === 'Escape' && seVenSugerencias) {
      evento.preventDefault();
      setListaAbierta(false);
      setActiva(null);
    } else if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
      if (!seVenSugerencias) {
        setListaAbierta(true);
        return;
      }
      evento.preventDefault();
      const paso = evento.key === 'ArrowDown' ? 1 : -1;
      const desde = posicionActiva === -1 && paso === -1 ? 0 : posicionActiva;
      setActiva(sugerencias[(desde + paso + sugerencias.length) % sugerencias.length] ?? null);
    }
  }

  const agrupadas = guardadas.filter(
    (etiqueta) => etiqueta.tambienEscritas.length > 0 && lista.includes(etiqueta.texto)
  );

  return (
    <details
      className={propios.bloque}
      open={abierto || error !== undefined}
      onToggle={(evento) => setAbierto(evento.currentTarget.open)}
    >
      <summary className={propios.titulo}>Etiquetas (opcional)</summary>

      <div className={propios.contenido}>
        <p className={propios.pista} id="pista-etiquetas">
          Agregá hasta cinco: una marca, herramienta, ocasión o especialidad que describa tu
          servicio.
        </p>

        {lista.length > 0 && (
          <ul ref={etiquetasRef} className={propios.etiquetas} aria-label="Etiquetas agregadas">
            {lista.map((texto, posicion) => (
              <li key={texto} className={propios.etiqueta}>
                <span className={propios.texto}>{texto}</span>
                <button
                  type="button"
                  className={propios.quitar}
                  aria-label={`Quitar etiqueta ${texto}`}
                  onClick={() => {
                    porEnfocar.current = posicion;
                    edicion.quitar(posicion);
                  }}
                >
                  <IconoX />
                </button>
              </li>
            ))}
          </ul>
        )}

        {agrupadas.map(({ texto, tambienEscritas }) => (
          <p className={propios.pista} key={texto}>
            También escribiste {tambienEscritas.map((otra) => `«${otra}»`).join(', ')}: cuenta como
            la misma etiqueta. Si guardás cambios en tus etiquetas, quedará solo «{texto}».
          </p>
        ))}

        <div className={propios.avisos} role="status">
          {edicion.avisos.map((aviso) => (
            <p className={propios.pista} key={aviso}>
              {aviso}
            </p>
          ))}
        </div>

        <label className={propios.rotulo} htmlFor={ID_DE_ENTRADA}>
          Nueva etiqueta
        </label>
        <div className={propios.fila}>
          <div className={propios.conSugerencias}>
            <Entrada
              ref={entradaRef}
              id={ID_DE_ENTRADA}
              type="text"
              autoComplete="off"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={seVenSugerencias}
              aria-controls="sugerencias-de-etiquetas"
              aria-activedescendant={
                elegida === undefined ? undefined : `sugerencia-de-etiqueta-${posicionActiva}`
              }
              aria-describedby={
                hayBorrador ? 'pista-etiquetas pista-de-borrador' : 'pista-etiquetas'
              }
              placeholder="Ej. Lenovo"
              value={borrador}
              mensajeDeError={error}
              onChange={(evento) => {
                edicion.escribir(evento.target.value);
                setListaAbierta(true);
                setActiva(null);
              }}
              onKeyDown={alTeclear}
              onBlur={() => {
                setListaAbierta(false);
                setActiva(null);
              }}
            />
            <ul
              id="sugerencias-de-etiquetas"
              className={propios.sugerencias}
              role="listbox"
              aria-label="Sugerencias de etiquetas"
              hidden={!seVenSugerencias}
            >
              {sugerencias.map((sugerencia, posicion) => (
                <li
                  key={sugerencia}
                  ref={posicion === posicionActiva ? opcionActivaRef : undefined}
                  id={`sugerencia-de-etiqueta-${posicion}`}
                  className={propios.sugerencia}
                  role="option"
                  aria-selected={posicion === posicionActiva}
                  // El foco se queda en la entrada: perderlo cerraría la lista antes del clic.
                  onMouseDown={(evento) => evento.preventDefault()}
                  onClick={() => agregar(sugerencia)}
                >
                  {sugerencia}
                </li>
              ))}
            </ul>
          </div>
          <Boton type="button" variante="contorno" onClick={() => agregar(borrador)}>
            Agregar
          </Boton>
        </div>
        {hayBorrador && (
          <p className={propios.pista} id="pista-de-borrador">
            Todavía no está entre tus etiquetas: presioná Enter o «Agregar».
          </p>
        )}
        <p className={propios.soloLectores} role="status">
          {edicion.anuncio}
        </p>
      </div>
    </details>
  );
}
