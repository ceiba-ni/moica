import type { PrecioPublicado } from '../../comun/precio';
import type { NivelVerificacion } from '../verificacion';

/** Cuántas calificaciones recibió una puntuación concreta. */
export interface TramoDeReputacion {
  estrellas: number;
  cantidad: number;
}

/**
 * Reputación de una persona en un rol, calculada por el backend.
 *
 * `promedio` es `null` cuando todavía no hay calificaciones: la interfaz lo
 * presenta como «Sin calificaciones» y nunca dibuja un `0.0`. El desglose llega
 * siempre con las cinco filas, de cinco a una estrella.
 */
export interface ReputacionPorRol {
  rol: 'CLIENTE' | 'PRESTADOR';
  promedio: number | null;
  cantidad: number;
  desglose: TramoDeReputacion[];
}

export interface ImagenPublicaDeServicio {
  idImagenServicioPublicado: number;
  urlImagen: string;
  textoAlternativo: string | null;
  ordenVisualizacion: number;
  fechaCreacion: string;
}

export interface MunicipioPublico {
  idMunicipio: number;
  nombreMunicipio: string;
  nombreDepartamento: string;
}

export interface PrestadorPublico {
  idPrestador: number;
  nombrePublico: string;
  urlImagenPerfil: string | null;
  descripcion: string;
  tipoPrestador: 'INDEPENDIENTE' | 'EMPRENDIMIENTO' | 'PYME';
  municipioPrincipal: MunicipioPublico;
  descripcionCobertura: string;
  disponibilidad: 'DISPONIBLE' | 'NO_DISPONIBLE';
  nivelVerificacion: NivelVerificacion;
  significadoVerificacion: string;
  advertenciaDeInsignia: string;
}

export interface ResumenPublicoDeServicio extends PrecioPublicado {
  idServicioPublicado: number;
  nombre: string;
  descripcion: string;
  idCategoriaServicio: number;
  nombreCategoria: string;
  idSubcategoriaServicio: number;
  nombreSubcategoria: string;
  idCategoriaSecundaria: number | null;
  nombreCategoriaSecundaria: string | null;
  /** La etiqueta que explica por qué aparece en esta búsqueda, si es que lo explica una. */
  etiquetaCoincidente?: string | null;
  imagenPrincipal: ImagenPublicaDeServicio | null;
  prestador: PrestadorPublico;
  reputacionPrestador: ReputacionPorRol;
}

export interface DetallePublicoDeServicio extends PrecioPublicado {
  idServicioPublicado: number;
  nombre: string;
  descripcion: string;
  idCategoriaServicio: number;
  nombreCategoria: string;
  idSubcategoriaServicio: number;
  nombreSubcategoria: string;
  idCategoriaSecundaria: number | null;
  nombreCategoriaSecundaria: string | null;
  /** Una API anterior a las etiquetas no las envía. */
  etiquetas?: string[];
  imagenes: ImagenPublicaDeServicio[];
  admiteContratacion: boolean;
  prestador: PrestadorPublico;
  reputacionPrestador: ReputacionPorRol;
}

export interface TrabajoPublico {
  idTrabajo: number;
  titulo: string;
  descripcion: string;
  fechaRealizacion: string | null;
  ordenVisualizacion: number;
  imagenes: Array<{
    idImagenTrabajoPortafolio: number;
    urlImagen: string;
    textoAlternativo: string | null;
    ordenVisualizacion: number;
    fechaCreacion: string;
  }>;
  fechaCreacion: string;
  fechaActualizacion: string;
}

export interface ContactoPublico {
  idMedioContactoPrestador: number;
  contenido: string;
  ordenVisualizacion: number;
}

export interface PerfilPublico {
  prestador: PrestadorPublico;
  portafolio: TrabajoPublico[];
  servicios: ResumenPublicoDeServicio[];
  admiteContratacion: boolean;
  reputacionPrestador: ReputacionPorRol;
  /** Solicitudes completadas como prestador; no depende del portafolio ni de las calificaciones. */
  trabajosCompletados: number;
  /** Los medios externos si el prestador eligió publicarlos; `null` si los reserva. */
  contactos: ContactoPublico[] | null;
}

export interface FiltrosDeBusqueda {
  texto: string;
  idCategoria: string;
  idSubcategoria: string;
  idMunicipio: string;
  /** Tope del total. Se aplica en el navegador, solo a precios fijos por trabajo. */
  precioMaximo?: string;
  /** Una sola a la vez; incluye sus equivalentes. */
  etiqueta?: string;
}

export interface DepartamentoPublico {
  idDepartamento: number;
  nombre: string;
  municipios: Array<{ idMunicipio: number; nombre: string }>;
}

export interface SubcategoriaPublica {
  idSubcategoriaServicio: number;
  nombre: string;
  descripcion: string | null;
}

export interface CategoriaPublica {
  idCategoriaServicio: number;
  nombre: string;
  descripcion: string | null;
  subcategorias: SubcategoriaPublica[];
}

/**
 * Un comentario que su autor decidió publicar.
 *
 * `nombreAutor` es `null` en uno anónimo. No hay nada más con que reconocer a quien lo escribió.
 */
export interface ComentarioPublico {
  referencia: string;
  puntuacion: number;
  comentario: string;
  /** Año y mes, `2026-12`. El día no se publica. */
  mes: string;
  nombreAutor: string | null;
}

export interface PaginaDeComentarios {
  comentarios: ComentarioPublico[];
  hayMas: boolean;
}
