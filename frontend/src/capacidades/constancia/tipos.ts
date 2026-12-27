/** Lo que se le dice a cualquiera que presente el código de una constancia. */
export interface CodigoReconocido {
  codigo: string;
  fechaAcuerdo: string;
  /** Si después se aceptó otro acuerdo. No se sabe cuál ni qué cambió. */
  hayUnoPosterior: boolean;
}
