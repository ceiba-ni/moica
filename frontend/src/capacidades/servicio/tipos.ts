import type { PrecioPublicado } from '../../comun/precio';

export type EstadoServicio = 'ACTIVO' | 'INACTIVO';

export interface ImagenDeServicio {
  idImagenServicioPublicado: number;
  urlImagen: string;
  textoAlternativo: string | null;
  ordenVisualizacion: number;
  fechaCreacion: string;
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
