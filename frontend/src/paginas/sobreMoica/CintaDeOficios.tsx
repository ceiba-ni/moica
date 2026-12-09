import base from './SobreMoica.module.css';
import estilos from './CintaDeOficios.module.css';

// Del ecosistema de categorías de `Docs/Design/IdentidadYConceptoDeMarca.md`.
const OFICIOS_DE_LA_CINTA_NARANJA = [
  'Electricidad',
  'Fontanería',
  'Carpintería',
  'Albañilería',
  'Pintura',
  'Cerrajería',
  'Jardinería',
  'Refrigeración',
  'Soporte técnico',
  'Programación',
  'Costura',
  'Sastrería',
] as const;

const OFICIOS_DE_LA_CINTA_TEAL = [
  'Mecánica',
  'Contabilidad',
  'Diseño gráfico',
  'Fotografía',
  'Tutorías',
  'Idiomas',
  'Música',
  'Barbería',
  'Peluquería',
  'Maquillaje',
  'Decoración de eventos',
  'Sonido e iluminación',
] as const;

/**
 * Dos cintas cruzadas con oficios de la comunidad.
 *
 * Se deslizan solo al desplazarse (nunca solas), así que no hay movimiento
 * automático que pausar. Las cintas son decoración; la lista se anuncia una
 * vez en texto para lectores de pantalla.
 */
export function CintaDeOficios() {
  return (
    <div className={estilos.cintas}>
      <p className={base.soloLectores}>
        En Moica caben todos los oficios:{' '}
        {[...OFICIOS_DE_LA_CINTA_NARANJA, ...OFICIOS_DE_LA_CINTA_TEAL].join(', ')}, y muchos más.
      </p>
      <Cinta oficios={OFICIOS_DE_LA_CINTA_TEAL} clase={estilos.cintaTeal} />
      <Cinta oficios={OFICIOS_DE_LA_CINTA_NARANJA} clase={estilos.cintaNaranja} />
    </div>
  );
}

function Cinta({ oficios, clase }: { oficios: readonly string[]; clase: string | undefined }) {
  // La lista va dos veces para que la pista nunca muestre su final al deslizarse.
  const repetidos = [...oficios, ...oficios];

  return (
    <div className={`${estilos.cinta} ${clase}`} aria-hidden="true">
      <div className={estilos.pista}>
        {repetidos.map((oficio, indice) => (
          <span key={`${oficio}-${indice}`} className={estilos.oficio}>
            {oficio}
          </span>
        ))}
      </div>
    </div>
  );
}
