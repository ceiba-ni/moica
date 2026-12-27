import { cuentaEsperada, enviarJson, obtenerJson } from '../../comun/api';
import type { ReporteAPresentar } from '../solicitud';
import type {
  CategoriaPublica,
  DepartamentoPublico,
  DetallePublicoDeServicio,
  FiltrosDeBusqueda,
  PaginaDeComentarios,
  PerfilPublico,
  ResumenPublicoDeServicio,
} from './tipos';

export async function buscarServiciosPublicos(
  filtros: FiltrosDeBusqueda
): Promise<ResumenPublicoDeServicio[]> {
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
  const consulta = parametros.toString();
  return obtenerJson<ResumenPublicoDeServicio[]>(
    consulta === '' ? '/api/servicios' : `/api/servicios?${consulta}`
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
