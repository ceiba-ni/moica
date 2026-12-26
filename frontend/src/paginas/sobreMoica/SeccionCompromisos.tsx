import type { ReactNode } from 'react';

import {
  IconoBalanza,
  IconoCheckCirculo,
  IconoDocumento,
  IconoEstrella,
  IconoMensaje,
  IconoUsuario,
  InsigniaVerificado,
} from '../../comun/componentes/ui';
import base from './SobreMoica.module.css';
import estilos from './SeccionCompromisos.module.css';

export function SeccionCompromisos() {
  return (
    <section className={base.seccion} aria-labelledby="titulo-compromisos">
      <div className={base.cabecera}>
        <p className={base.antetitulo}>Nuestros compromisos</p>
        <h2 id="titulo-compromisos" className={base.titulo}>
          Cómo cuidamos la confianza
        </h2>
        <p className={base.entradilla}>La reputación no se promete: se demuestra.</p>
      </div>

      <ul className={estilos.bento}>
        <Tarjeta
          clase={estilos.identidad}
          icono={<IconoDocumento />}
          titulo="Identidad revisada por personas"
          descripcion="Antes de aparecer en el catálogo, cada prestador envía sus documentos y alguien de nuestro equipo los revisa a mano. Nada se aprueba en automático."
          ilustracion={<PerfilVerificado />}
        />
        <Tarjeta
          clase={estilos.resenas}
          icono={<IconoEstrella />}
          titulo="Reseñas de servicios reales"
          descripcion="Solo se califica un servicio completado, y ambas partes pueden calificarse. Cada estrella viene de un trabajo que sí ocurrió."
          ilustracion={<ResenaCompletada />}
        />
        <Tarjeta
          clase={estilos.contacto}
          icono={<IconoMensaje />}
          titulo="Nadie te contacta sin permiso"
          descripcion="El chat se abre al contratar o antes, si las dos personas quieren conversar. Cada prestador decide si sus medios de contacto son públicos."
          ilustracion={<SolicitudAceptada />}
        />
        <Tarjeta
          clase={estilos.reglas}
          icono={<IconoBalanza />}
          titulo="Reglas claras para todos"
          descripcion="Si algo sale mal, puedes reportarlo. Un equipo de moderación revisa cada caso y deja constancia de cada decisión."
          ilustracion={<RecorridoDeModeracion />}
        />
      </ul>
    </section>
  );
}

function Tarjeta({
  clase,
  icono,
  titulo,
  descripcion,
  ilustracion,
}: {
  clase: string | undefined;
  icono: ReactNode;
  titulo: string;
  descripcion: string;
  ilustracion: ReactNode;
}) {
  return (
    <li className={`${estilos.tarjeta} ${clase} ${base.revelar}`}>
      <div className={estilos.ilustracion} aria-hidden="true">
        {ilustracion}
      </div>
      <div className={estilos.texto}>
        <span className={estilos.icono}>{icono}</span>
        <h3 className={estilos.titulo}>{titulo}</h3>
        <p className={estilos.descripcion}>{descripcion}</p>
      </div>
    </li>
  );
}

/* Las ilustraciones imitan piezas de la interfaz; no llevan datos reales. */

function PerfilVerificado() {
  return (
    <div className={estilos.perfil}>
      <div className={estilos.cabeceraDePerfil}>
        <span className={estilos.avatar}>
          <IconoUsuario />
        </span>
        <span className={estilos.lineas}>
          <span className={estilos.linea} />
          <span className={`${estilos.linea} ${estilos.lineaCorta}`} />
        </span>
        <InsigniaVerificado />
      </div>
      <ul className={estilos.pasos}>
        {['Documento de identidad', 'Revisión manual', 'Perfil publicado'].map((paso) => (
          <li key={paso} className={estilos.paso}>
            <IconoCheckCirculo />
            {paso}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ResenaCompletada() {
  return (
    <div className={estilos.resena}>
      <span className={estilos.estrellas}>
        {[1, 2, 3, 4, 5].map((estrella) => (
          <IconoEstrella key={estrella} />
        ))}
      </span>
      <span className={estilos.pildora}>Servicio completado</span>
    </div>
  );
}

function SolicitudAceptada() {
  return (
    <div className={estilos.conversacion}>
      <span className={estilos.estados}>
        <span className={`${estilos.pildora} ${estilos.pildoraApagada}`}>Pendiente</span>
        <span className={estilos.flechita}>→</span>
        <span className={estilos.pildora}>Aceptada</span>
      </span>
      <span className={`${estilos.globo} ${estilos.globoEntrante}`}>¿Te queda bien el martes?</span>
      <span className={`${estilos.globo} ${estilos.globoSaliente}`}>¡Perfecto, ahí estaré!</span>
    </div>
  );
}

function RecorridoDeModeracion() {
  return (
    <ol className={estilos.recorrido}>
      {['Reporte', 'Revisión', 'Decisión registrada'].map((etapa) => (
        <li key={etapa} className={estilos.etapa}>
          <span className={estilos.nodo} />
          {etapa}
        </li>
      ))}
    </ol>
  );
}
