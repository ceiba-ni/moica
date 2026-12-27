import type { PrecioPublicado } from '../../comun/precio';

export type EstadoServicio = 'ACTIVO' | 'INACTIVO';

export interface ImagenDeServicio {
  idImagenServicioPublicado: number;
  urlImagen: string;
  textoAlternativo: string | null;
  ordenVisualizacion: number;
  fechaCreacion: string;
}

export interface EtiquetaPropia {
  /** La primera grafía elegida, que es la que se muestra en público. */
  texto: string;
  /** Otras grafías guardadas que hoy cuentan como la misma. */
  tambienEscritas: string[];
}

export interface ServicioPropio extends PrecioPublicado {
  idServicioPublicado: number;
  nombre: string;
  descripcion: string;
  estado: EstadoServicio;
  idCategoriaServicio: number;
  nombreCategoria: string;
  idSubcategoriaServicio: number;
  nombreSubcategoria: string;
  idCategoriaSecundaria: number | null;
  nombreCategoriaSecundaria: string | null;
  /** Una por grupo de equivalentes. Una API anterior a las etiquetas no la envía. */
  etiquetas?: EtiquetaPropia[];
  imagenes: ImagenDeServicio[];
  fechaCreacion: string;
  fechaActualizacion: string;
}

export interface DatosDeServicio extends PrecioPublicado {
  nombre: string;
  descripcion: string;
  idSubcategoriaServicio: number;
  /** `null` deja el servicio solo en la categoría principal. */
  idCategoriaSecundaria: number | null;
  /** Sin definir conserva las guardadas; una lista vacía las retira. */
  etiquetas?: string[];
}

export interface CategoriaDeServicio {
  idCategoriaServicio: number;
  nombre: string;
  descripcion: string | null;
  subcategorias: SubcategoriaDeServicio[];
}

export interface SubcategoriaDeServicio {
  idSubcategoriaServicio: number;
  nombre: string;
  descripcion: string | null;
}
