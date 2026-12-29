import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';

import { Boton, Entrada } from '../../../comun/componentes/ui';
import estilos from '../../../comun/estilos/formulario.module.css';
import { rutaDeComprobacion } from '../rutas';

/** Para quien tiene el papel y no puede escanear el QR. */
export default function FormularioDeCodigo({ inicial = '' }: { inicial?: string }) {
  const [codigo, setCodigo] = useState(inicial);
  const [falta, setFalta] = useState(false);
  const navegar = useNavigate();

  const comprobar = (evento: FormEvent) => {
    evento.preventDefault();
    const escrito = codigo.trim();
    setFalta(escrito === '');
    if (escrito !== '') {
      navegar(rutaDeComprobacion(escrito));
    }
  };

  return (
    <form className={estilos.formulario} onSubmit={comprobar} noValidate>
      <div className={estilos.campo}>
        <label className={estilos.etiqueta} htmlFor="codigo-constancia">
          Código de la constancia
        </label>
        <Entrada
          id="codigo-constancia"
          value={codigo}
          onChange={(evento) => setCodigo(evento.target.value)}
          placeholder="MOI-XXXX-XXXX-XXXX"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          mensajeDeError={falta ? 'Escribí el código que está debajo del QR.' : undefined}
        />
      </div>
      <Boton type="submit">Comprobar el código</Boton>
    </form>
  );
}
