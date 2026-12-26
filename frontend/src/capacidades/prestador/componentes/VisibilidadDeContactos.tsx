import { ErrorDeApi } from '../../../comun/api';
import { useVisibilidadDeContactos } from '../hooks/usePerfilPrestador';
import propios from '../paginas/prestador.module.css';
import type { PerfilPrestador, VisibilidadContactos as Visibilidad } from '../tipos';

const OPCIONES: ReadonlyArray<{ valor: Visibilidad; titulo: string; detalle: string }> = [
  {
    valor: 'TRAS_CONTRATAR',
    titulo: 'Solo quien me contrata',
    detalle: 'Los ve el cliente cuando ambos acuerdan una oferta.',
  },
  {
    valor: 'SIEMPRE',
    titulo: 'Cualquiera que vea mi perfil público',
    detalle: 'También personas sin cuenta en Moica.',
  },
];

/** La preferencia vale para todos los medios del perfil a la vez, y se guarda al elegirla. */
export default function VisibilidadDeContactos({ perfil }: { perfil: PerfilPrestador }) {
  const cambio = useVisibilidadDeContactos();
  const elegida = cambio.isPending ? cambio.variables : perfil.visibilidadContactos;

  return (
    <fieldset className={propios.grupoDeVisibilidad} aria-busy={cambio.isPending}>
      <legend className={propios.etiqueta}>¿Quién puede ver tus medios de contacto?</legend>
      {OPCIONES.map((opcion) => (
        <label key={opcion.valor} className={propios.opcionDeTipo}>
          <input
            type="radio"
            name="visibilidad-contactos"
            value={opcion.valor}
            checked={elegida === opcion.valor}
            onChange={() => {
              // Sin `disabled`: deshabilitarlo al guardar le quitaría el foco a quien usa teclado.
              if (!cambio.isPending) {
                cambio.mutate(opcion.valor);
              }
            }}
          />
          <span>
            <strong>{opcion.titulo}</strong>
            <span className={propios.pista}> {opcion.detalle}</span>
          </span>
        </label>
      ))}
      {cambio.error !== null ? (
        <p className={`${propios.aviso} ${propios.avisoDeError}`} role="alert">
          {cambio.error instanceof ErrorDeApi
            ? cambio.error.message
            : 'No pudimos guardar el cambio. Tus contactos siguen como estaban.'}
        </p>
      ) : null}
    </fieldset>
  );
}
