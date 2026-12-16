/** Comentario del Empleado para Paola u Oscar (sección 8.6). Nunca se borra. */
export interface Comentario {
  id: string;
  para: "paola" | "oscar";
  /** Usuario que lo mandó (para mostrarle sus enviados). */
  deUsuario: string;
  /** Nombre que se muestra ("Carlos"). */
  de: string;
  mensaje: string;
  fecha: string;
  /** Cuándo lo abrió quien lo recibe. */
  visto?: string;
  /** Cuándo lo marcó como "Entendido". */
  entendido?: string;
}

export type EstadoComentario = "enviado" | "visto" | "entendido";

/** Nota libre del block de notas: cada quien (Paola u Oscar) ve solo las suyas. */
export interface NotaPersonal {
  id: string;
  dueno: "paola" | "oscar";
  titulo: string;
  contenido: string;
  creada: string;
  editada: string;
}

export interface ComentarioEnviado {
  id: string;
  para: "paola" | "oscar";
  mensaje: string;
  fecha: string;
  estado: EstadoComentario;
}
