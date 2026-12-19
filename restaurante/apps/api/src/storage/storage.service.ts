import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { randomBytes } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import { join } from "path";
import { CONFIG, type AppConfig } from "../config";

const TYPES: Record<string, { ext: string; magic: (b: Buffer) => boolean }> = {
  "image/jpeg": { ext: "jpg", magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  "image/png": { ext: "png", magic: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  "image/webp": { ext: "webp", magic: (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" },
  "image/avif": { ext: "avif", magic: (b) => b.subarray(4, 12).toString().startsWith("ftypavi") },
};

/**
 * Fotos subidas desde el panel (logo, platos, galería, eventos, equipo). Se guardan en disco y la API las
 * sirve en /media. Para producción con varias instancias, monta el directorio
 * en un volumen compartido o sustituye `save` por un adaptador S3 y apunta
 * MEDIA_PUBLIC_URL a la CDN.
 */
export const UPLOAD_KINDS = ["logo", "platos", "galeria", "eventos", "equipo", "general"] as const;
export type UploadKind = (typeof UPLOAD_KINDS)[number];

@Injectable()
export class StorageService {
  constructor(@Inject(CONFIG) private readonly cfg: AppConfig) {}

  async saveImage(file: { buffer: Buffer; mimetype: string; size: number }, kind: UploadKind = "general") {
    const t = TYPES[file.mimetype];
    if (!t || !t.magic(file.buffer)) throw new BadRequestException("Formato no permitido: usa JPG, PNG, WebP o AVIF");
    if (file.size > this.cfg.storage.maxImageBytes) throw new BadRequestException("La imagen supera 5 MB");
    const d = new Date();
    const folder = `${kind}/${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}`;
    const name = `${randomBytes(12).toString("hex")}.${t.ext}`;
    await mkdir(join(this.cfg.storage.dir, folder), { recursive: true });
    await writeFile(join(this.cfg.storage.dir, folder, name), file.buffer);
    return { url: `${this.cfg.storage.publicUrl}/${folder}/${name}` };
  }
}
