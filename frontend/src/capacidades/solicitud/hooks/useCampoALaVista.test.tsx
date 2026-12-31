import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useCampoALaVista } from './useCampoALaVista';

const VENTANA = 700;
const CAMPO = 100;

/**
 * La página que jsdom no mide: `encima` y `debajo` son los altos de lo que rodea al campo.
 *
 * `pintar` hace lo que el navegador en cada cuadro, y en ese orden: avisa de los desplazamientos,
 * ancla si le toca y llama a los `ResizeObserver` con algo pendiente.
 */
class PaginaSimulada {
  encima = 300;
  campo = CAMPO;
  debajo = 2_000;
  desplazamiento = 0;
  /** Los pedidos de la página, no los de la persona ni los del navegador. */
  pedidos: ScrollIntoViewOptions[] = [];
  readonly observadores = new Set<ObservadorSimulado>();
  private avisado = 0;
  private medida = '';

  arriba = () => this.encima - this.desplazamiento;

  desplazar(recorrido: number) {
    this.desplazamiento += recorrido;
  }

  async pintar({ anclar = 0 } = {}) {
    // Los `MutationObserver` avisan antes que el cuadro.
    await act(async () => {});
    if (this.avisado !== this.desplazamiento) fireEvent.scroll(window);
    this.desplazamiento += anclar;
    const medida = `${window.innerWidth}×${this.encima + this.campo + this.debajo}`;
    for (const observador of [...this.observadores]) {
      if (observador.pendiente || medida !== this.medida) observador.avisar();
    }
    this.medida = medida;
    if (this.avisado !== this.desplazamiento) fireEvent.scroll(window);
    this.avisado = this.desplazamiento;
  }
}

class ObservadorSimulado {
  pendiente = false;
  private readonly alCambiar: () => void;
  constructor(alCambiar: () => void) {
    this.alCambiar = alCambiar;
  }
  observe() {
    this.pendiente = true;
    pagina.observadores.add(this);
  }
  unobserve() {
    this.pendiente = false;
  }
  disconnect() {
    pagina.observadores.delete(this);
  }
  avisar() {
    this.pendiente = false;
    this.alCambiar();
  }
}

let pagina: PaginaSimulada;

interface Estado {
  /** Lo que llegó del servidor y se muestra por encima del campo. */
  noticia?: string;
  tapado?: boolean;
  sinCampo?: boolean;
  sinContenido?: boolean;
  solicitud?: string;
}

function Detalle({
  noticia = '',
  tapado = false,
  sinCampo = false,
  sinContenido = false,
  solicitud = '21',
}: Estado) {
  const zona = useRef<HTMLDivElement>(null);
  useCampoALaVista(zona, solicitud);
  return (
    <>
      <div ref={zona}>
        {sinContenido ? (
          <p>{noticia}</p>
        ) : (
          <div inert={tapado}>
            <p>{noticia}</p>
            {sinCampo ? null : <textarea aria-label="Mensaje" />}
            <input aria-label="Motivo" />
            <input type="checkbox" aria-label="Avisarme" />
            <button type="button">Enviar</button>
          </div>
        )}
      </div>
      <input aria-label="Buscar" />
    </>
  );
}

describe('useCampoALaVista', () => {
  let actualizar: (estado: Estado) => void;
  let desmontar: () => void;

  beforeEach(async () => {
    pagina = new PaginaSimulada();
    vi.stubGlobal('ResizeObserver', ObservadorSimulado);
    vi.stubGlobal('innerHeight', VENTANA);
    vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => pagina.desplazamiento);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(0, pagina.arriba(), 300, pagina.campo)
    );
    // `nearest`: lo mínimo para que entre, sin lo que reserva `scroll-padding`. Si no cabe, el borde
    // que queda más cerca; si ya ocupa todo lo que se ve, nada.
    Element.prototype.scrollIntoView = function (opciones) {
      pagina.pedidos.push(opciones as ScrollIntoViewOptions);
      const estilo = document.documentElement.style;
      const porArriba = pagina.arriba() - (Number.parseFloat(estilo.scrollPaddingTop) || 0);
      const limite = VENTANA - (Number.parseFloat(estilo.scrollPaddingBottom) || 0);
      const porAbajo = pagina.arriba() + pagina.campo - limite;
      if (porArriba < 0 && porAbajo < 0) pagina.desplazar(Math.max(porArriba, porAbajo));
      if (porArriba > 0 && porAbajo > 0) pagina.desplazar(Math.min(porArriba, porAbajo));
    };
    const { rerender, unmount } = render(<Detalle />);
    actualizar = (estado) => rerender(<Detalle {...estado} />);
    desmontar = unmount;
    await pagina.pintar();
  });

  afterEach(() => {
    document.documentElement.removeAttribute('style');
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const campo = () => screen.getByLabelText('Mensaje');

  async function escribir() {
    act(() => campo().focus());
    await pagina.pintar();
  }

  /** Llega algo que agrega ese alto por encima del campo. */
  function llega(alto: number, estado: Estado = {}) {
    pagina.encima += alto;
    actualizar({ noticia: `Creció ${pagina.encima}`, ...estado });
  }

  describe('corrige', () => {
    it('lo justo para que el campo se vea entero, sin animación y sin tocar el foco', async () => {
      await escribir();
      const enfocar = vi.spyOn(HTMLElement.prototype, 'focus');
      llega(386);
      await pagina.pintar();

      expect(pagina.pedidos).toEqual([
        { block: 'nearest', inline: 'nearest', behavior: 'instant' },
      ]);
      expect(pagina.arriba()).toBe(VENTANA - CAMPO);
      expect(enfocar).not.toHaveBeenCalled();
      expect(campo()).toHaveFocus();
    });

    it('cada vez que crece, no solo la primera', async () => {
      await escribir();
      llega(386);
      await pagina.pintar();
      llega(200);
      await pagina.pintar();
      expect(pagina.pedidos).toHaveLength(2);
      expect(pagina.arriba()).toBe(VENTANA - CAMPO);
    });

    it('si quedó por encima de la ventana porque lo de arriba se achicó', async () => {
      pagina.encima = 900;
      pagina.desplazar(800);
      await escribir();
      llega(-300);
      await pagina.pintar();
      expect(pagina.arriba()).toBe(0);
    });

    it('si se veía solo en parte y el contenido lo movió', async () => {
      pagina.encima = 650;
      await escribir();
      llega(40);
      await pagina.pintar();
      expect(pagina.arriba()).toBe(VENTANA - CAMPO);
    });

    it('si cambió de lugar sin que cambie el alto de la página', async () => {
      await escribir();
      pagina.debajo -= 386;
      llega(386);
      await pagina.pintar();
      expect(pagina.arriba()).toBe(VENTANA - CAMPO);
    });

    it('por encima de lo que reserva un aviso fijo', async () => {
      document.documentElement.style.scrollPaddingBottom = '128px';
      await escribir();
      llega(250);
      await pagina.pintar();
      expect(pagina.arriba()).toBe(VENTANA - 128 - CAMPO);
    });

    it('por debajo de lo que reserva algo fijo arriba', async () => {
      document.documentElement.style.scrollPaddingTop = '60px';
      pagina.desplazar(200);
      await escribir();
      llega(-70);
      await pagina.pintar();
      expect(pagina.arriba()).toBe(60);
    });

    it('también si se escribe en un `input` de texto', async () => {
      act(() => screen.getByLabelText('Motivo').focus());
      await pagina.pintar();
      llega(386);
      await pagina.pintar();
      expect(pagina.arriba()).toBe(VENTANA - CAMPO);
    });

    it('si el campo no cabe en la ventana, para que se vea todo lo que entra', async () => {
      pagina.campo = 900;
      await escribir();
      llega(200);
      await pagina.pintar();
      expect(pagina.arriba()).toBe(0);
    });

    it('una sola vez en `StrictMode`, y no deja nada observando al desmontar', async () => {
      desmontar();
      const { rerender, unmount } = render(<Detalle />, { wrapper: StrictMode });
      actualizar = (estado) => rerender(<Detalle {...estado} />);
      expect(pagina.observadores.size).toBe(1);
      await escribir();
      llega(386);
      await pagina.pintar();
      expect(pagina.pedidos).toHaveLength(1);
      expect(pagina.arriba()).toBe(VENTANA - CAMPO);

      unmount();
      expect(pagina.observadores.size).toBe(0);
    });

    it('si en el mismo cuadro el navegador recortó el desplazamiento porque la página se achicó', async () => {
      pagina.encima = 1_500;
      pagina.desplazar(1_200);
      await escribir();
      llega(35);
      pagina.desplazar(-500);
      await pagina.pintar();
      expect(pagina.arriba()).toBe(VENTANA - CAMPO);
    });
  });

  describe('no mueve la página', () => {
    it('si el campo cambió de lugar, pero se ve entero', async () => {
      await escribir();
      llega(200);
      await pagina.pintar();
      expect(pagina.arriba()).toBe(500);
      expect(pagina.pedidos).toEqual([]);
    });

    it('si el navegador ya lo dejó en su sitio', async () => {
      await escribir();
      llega(386);
      await pagina.pintar({ anclar: 386 });
      expect(pagina.arriba()).toBe(300);
      expect(pagina.pedidos).toEqual([]);
    });

    it('si la persona ya pasó a otro control', async () => {
      await escribir();
      act(() => screen.getByRole('button', { name: 'Enviar' }).focus());
      llega(386);
      await pagina.pintar();
      expect(pagina.pedidos).toEqual([]);
    });

    it('si el campo perdió el foco y no lo tiene nadie', async () => {
      await escribir();
      act(() => campo().blur());
      llega(386);
      await pagina.pintar();
      expect(pagina.pedidos).toEqual([]);
    });

    it('si la persona se había desplazado hasta perderlo de vista', async () => {
      await escribir();
      pagina.desplazar(450);
      await pagina.pintar();
      // Asoma apenas: tampoco se lo termina de traer.
      llega(100);
      await pagina.pintar();
      expect(pagina.desplazamiento).toBe(450);
      expect(pagina.pedidos).toEqual([]);
    });

    it('si solo se desplaza la persona', async () => {
      await escribir();
      pagina.desplazar(250);
      await pagina.pintar();
      pagina.desplazar(100);
      await pagina.pintar();
      expect(pagina.pedidos).toEqual([]);
    });

    it('si la persona achica la ventana y el campo queda afuera', async () => {
      await escribir();
      vi.stubGlobal('innerWidth', 320);
      pagina.encima += 500;
      fireEvent(window, new Event('resize'));
      await pagina.pintar();
      expect(pagina.pedidos).toEqual([]);
    });

    it('si el campo dejó de existir', async () => {
      await escribir();
      llega(386, { sinCampo: true });
      await pagina.pintar();
      expect(pagina.pedidos).toEqual([]);
    });

    it('si se escribe fuera del detalle', async () => {
      act(() => screen.getByLabelText('Buscar').focus());
      llega(386);
      await pagina.pintar();
      expect(pagina.pedidos).toEqual([]);
    });

    it('si se escribe fuera del detalle y se pasa a otra solicitud', async () => {
      act(() => screen.getByLabelText('Buscar').focus());
      actualizar({ solicitud: '22' });
      await pagina.pintar();
      llega(386, { solicitud: '22' });
      await pagina.pintar();
      expect(pagina.pedidos).toEqual([]);
    });

    it('si el control enfocado no es de texto', async () => {
      act(() => screen.getByLabelText('Avisarme').focus());
      llega(386);
      await pagina.pintar();
      expect(pagina.pedidos).toEqual([]);
    });

    it('si el cambio es pasar a otra solicitud', async () => {
      await escribir();
      llega(386, { solicitud: '22' });
      await pagina.pintar();
      expect(pagina.pedidos).toEqual([]);
    });

    it('si el detalle ya se desmontó', async () => {
      await escribir();
      desmontar();
      expect(pagina.observadores.size).toBe(0);
      pagina.desplazar(100);
      await pagina.pintar();
      expect(pagina.pedidos).toEqual([]);
    });
  });

  describe('mientras el detalle está tapado', () => {
    /** Lo mismo que `ConSesionConfirmada`: tapa, quita el foco y después lo devuelve. */
    function tapar() {
      actualizar({ tapado: true });
      act(() => campo().blur());
    }

    function destapar() {
      actualizar({ noticia: `Creció ${pagina.encima}` });
      act(() => campo().focus({ preventScroll: true }));
    }

    it('espera a destaparse para dejar a la vista el campo que el contenido movió', async () => {
      await escribir();
      tapar();
      await pagina.pintar();
      llega(386, { tapado: true });
      await pagina.pintar();
      expect(pagina.pedidos).toEqual([]);

      destapar();
      await pagina.pintar();
      expect(pagina.arriba()).toBe(VENTANA - CAMPO);
    });

    it('también si se tapó, cambió y se destapó sin pintar en el medio', async () => {
      await escribir();
      tapar();
      await act(async () => {});
      llega(386, { tapado: true });
      destapar();
      await pagina.pintar();
      expect(pagina.arriba()).toBe(VENTANA - CAMPO);
    });

    it('también si la ventana se achicó mientras tanto', async () => {
      await escribir();
      tapar();
      await pagina.pintar();
      vi.stubGlobal('innerWidth', 320);
      pagina.encima += 500;
      fireEvent(window, new Event('resize'));
      await pagina.pintar();
      destapar();
      await pagina.pintar();
      expect(pagina.arriba()).toBe(VENTANA - CAMPO);
    });

    it('no mueve la página si no cambió nada, aunque el campo se viera en parte', async () => {
      pagina.encima = 650;
      await escribir();
      tapar();
      await pagina.pintar();
      destapar();
      await pagina.pintar();
      expect(pagina.pedidos).toEqual([]);
    });

    it('no lo trae si la persona se desplazó lejos mientras tanto', async () => {
      await escribir();
      tapar();
      await pagina.pintar();
      llega(386, { tapado: true });
      await pagina.pintar();
      pagina.desplazar(1_500);
      await pagina.pintar();
      destapar();
      await pagina.pintar();
      expect(pagina.pedidos).toEqual([]);
    });

    it('olvida el campo si se fue junto con lo que lo tapaba', async () => {
      await escribir();
      tapar();
      await pagina.pintar();
      actualizar({ sinContenido: true });
      await pagina.pintar();

      const medir = vi.mocked(Element.prototype.getBoundingClientRect);
      medir.mockClear();
      llega(386, { sinContenido: true });
      await pagina.pintar();
      expect(medir).not.toHaveBeenCalled();
    });

    it('no lo trae si al destaparse el foco es de otro control', async () => {
      await escribir();
      tapar();
      await pagina.pintar();
      llega(386, { tapado: true });
      await pagina.pintar();
      actualizar({ noticia: 'Destapado' });
      act(() => screen.getByRole('button', { name: 'Enviar' }).focus());
      await pagina.pintar();
      expect(pagina.pedidos).toEqual([]);
    });
  });
});
