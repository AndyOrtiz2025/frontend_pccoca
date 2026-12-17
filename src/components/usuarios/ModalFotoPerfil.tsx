"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Trash2 } from "lucide-react";
import { Alert, Button, Modal, useToast } from "@/components/ui";
import { MAX_BYTES_FOTO } from "@/lib/archivos";
import { pedirApi } from "@/lib/http";
import { IMAGEN_PERMITIDA } from "@/lib/imagen";

const TIPOS = ["image/jpeg", "image/png", "image/webp"];

interface ModalFotoPerfilProps {
  open: boolean;
  onClose: () => void;
  /** La foto que tiene ahora, si tiene. */
  fotoActual?: string;
  /** Para la inicial cuando no hay foto. */
  nombre: string;
}

/** Paola u Oscar ponen, cambian o quitan su foto de perfil. */
export function ModalFotoPerfil({ open, onClose, fotoActual, nombre }: ModalFotoPerfilProps) {
  const router = useRouter();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  const urlNueva = useMemo(() => (archivo ? URL.createObjectURL(archivo) : null), [archivo]);
  useEffect(
    () => () => {
      if (urlNueva) URL.revokeObjectURL(urlNueva);
    },
    [urlNueva],
  );
  const vista = urlNueva ?? fotoActual;

  function cerrar() {
    if (trabajando) return;
    setArchivo(null);
    setError(null);
    onClose();
  }

  function elegir(f: File | undefined) {
    if (input.current) input.current.value = "";
    if (!f) return;
    if (!TIPOS.includes(f.type)) {
      setError("La foto debe ser JPG, PNG o WebP");
      return;
    }
    if (f.size > MAX_BYTES_FOTO) {
      setError("La foto pesa más de 2 MB");
      return;
    }
    setError(null);
    setArchivo(f);
  }

  async function enviar(accion: "guardar" | "quitar") {
    setTrabajando(true);
    setError(null);
    try {
      if (accion === "guardar" && archivo) {
        const form = new FormData();
        form.append("foto", archivo);
        await pedirApi("POST", "/api/perfil/foto", form);
        toast("Foto actualizada", "success");
      } else {
        await pedirApi("DELETE", "/api/perfil/foto");
        toast("Foto quitada", "success");
      }
      setArchivo(null);
      onClose();
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar la foto");
    } finally {
      setTrabajando(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={cerrar}
      title="Foto de perfil"
      subtitle="Se ve en tu menú de arriba y en Mi perfil. JPG, PNG o WebP de hasta 2 MB."
      footer={
        <>
          {fotoActual && !archivo && (
            <Button
              variant="outline"
              className="mr-auto"
              disabled={trabajando}
              onClick={() => enviar("quitar")}
            >
              <Trash2 /> Quitar foto
            </Button>
          )}
          <Button variant="outline" disabled={trabajando} onClick={cerrar}>
            Cancelar
          </Button>
          <Button disabled={!archivo || trabajando} onClick={() => enviar("guardar")}>
            {trabajando ? "Guardando…" : "Guardar foto"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col items-center gap-4">
        {vista && IMAGEN_PERMITIDA.test(vista) ? (
          // eslint-disable-next-line @next/next/no-img-element -- foto del sistema o vista previa local
          <img
            src={vista}
            alt="Vista previa de tu foto"
            className="size-32 rounded-full object-cover shadow-md"
          />
        ) : (
          <span
            aria-hidden
            className="flex size-32 items-center justify-center rounded-full bg-gold-500 text-[48px] font-semibold text-navy-900 shadow-md"
          >
            {nombre.slice(0, 1).toUpperCase()}
          </span>
        )}
        <input
          ref={input}
          type="file"
          accept=".jpg,.jpeg,.png,.webp"
          className="sr-only"
          aria-label="Elegir foto de perfil"
          onChange={(e) => elegir(e.target.files?.[0])}
        />
        <Button variant="outline" disabled={trabajando} onClick={() => input.current?.click()}>
          <Camera /> {vista ? "Elegir otra foto" : "Elegir foto"}
        </Button>
        {error && <Alert tone="danger">{error}</Alert>}
      </div>
    </Modal>
  );
}
