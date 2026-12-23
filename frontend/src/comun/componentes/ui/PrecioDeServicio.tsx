import { partesDelPrecio, type PrecioPublicado } from '../../precio';

/** El precio con el importe destacado. El tamaño y el color los pone quien lo usa. */
export function PrecioDeServicio({
  precio,
  className,
}: {
  precio: PrecioPublicado;
  className?: string;
}) {
  const { prefijo, valor, sufijo } = partesDelPrecio(precio);
  return (
    <p className={className}>
      {prefijo}
      <strong>{valor}</strong>
      {sufijo}
    </p>
  );
}
