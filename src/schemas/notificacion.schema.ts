import { z } from "zod";

/** Ids de avisos que se marcan como leídos o se eliminan. */
export const idsAvisosSchema = z.object({ ids: z.array(z.string().max(200)).min(1).max(200) });

export const leidasSchema = z.union([z.object({ todas: z.literal(true) }), idsAvisosSchema]);
export const eliminarAvisosSchema = z.union([
  z.object({ leidas: z.literal(true) }),
  idsAvisosSchema,
]);
