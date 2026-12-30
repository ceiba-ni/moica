import { cuentaEsperada, enviarJson, obtenerJson } from '../../comun/api';
import type { ReporteAPresentar } from '../solicitud';
import type {
  CategoriaPublica,
  DepartamentoPublico,
  DetallePublicoDeServicio,
  FiltrosDeBusqueda,
  PaginaDeBusqueda,
  PaginaDeComentarios,
  PerfilPublico,
} from './tipos';

export async function buscarServiciosPublicos(
  filtros: FiltrosDeBusqueda,
  senal?: AbortSignal
): Promise<PaginaDeBusqueda> {
  const parametros = new URLSearchParams();
  if (filtros.texto.trim() !== '') {
    parametros.set('texto', filtros.texto.trim());
  }
  if (filtros.idCategoria !== '') {
    if (/^\d+$/.test(filtros.idCategoria)) {
      parametros.set('idCategoria', filtros.idCategoria);
    } else {
      parametros.set('idCategoria', '9999');
    }
  }
  if (filtros.idSubcategoria !== '') {
    parametros.set('idSubcategoria', filtros.idSubcategoria);
  }
  if (filtros.idMunicipio !== '') {
    parametros.set('idMunicipio', filtros.idMunicipio);
  }
  const etiqueta = filtros.etiqueta?.trim() ?? '';
  if (etiqueta !== '') {
    parametros.set('etiqueta', etiqueta);
  }
  if (filtros.precioMaximo) {
    parametros.set('precioMaximo', filtros.precioMaximo);
  }
  if (filtros.orden) {
    parametros.set('orden', filtros.orden);
  }
  if (filtros.pagina !== undefined && filtros.pagina > 1) {
    parametros.set('pagina', String(filtros.pagina));
  }
  const consulta = parametros.toString();
  return obtenerJson<PaginaDeBusqueda>(
    consulta === '' ? '/api/servicios/busqueda' : `/api/servicios/busqueda?${consulta}`,
    undefined,
    senal
  );
}

export async function obtenerServicioPublico(
  idServicio: number
): Promise<DetallePublicoDeServicio> {
  return obtenerJson<DetallePublicoDeServicio>(`/api/servicios/${idServicio}`);
}

export async function obtenerPrestadorPublico(idPrestador: number): Promise<PerfilPublico> {
  return obtenerJson<PerfilPublico>(`/api/prestadores/${idPrestador}`);
}

export async function listarComentarios(
  idPrestador: number,
  pagina: number
): Promise<PaginaDeComentarios> {
  return obtenerJson<PaginaDeComentarios>(
    `/api/prestadores/${idPrestador}/comentarios?pagina=${pagina}`
  );
}

export async function reportarComentario(
  idUsuario: number | undefined,
  referencia: string,
  reporte: ReporteAPresentar
): Promise<void> {
  await enviarJson(
    'POST',
    `/api/comentarios/${referencia}/reporte`,
    reporte,
    cuentaEsperada(idUsuario)
  );
}

export async function listarDepartamentosPublicos(): Promise<DepartamentoPublico[]> {
  return obtenerJson<DepartamentoPublico[]>('/api/catalogos/departamentos');
}

export async function listarCategoriasPublicas(): Promise<CategoriaPublica[]> {
  return obtenerJson<CategoriaPublica[]>('/api/catalogos/categorias');
}
