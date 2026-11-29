import type { ImageType, Library } from "@betternotez/core";

/** The longest side a picture is stored at. A phone photo shrinks to this, which keeps the library small. */
const MAX_SIDE_PX = 2400;

export interface PreparedImage {
  readonly bytes: Uint8Array;
  readonly type: ImageType;
  /** The stored picture's size in pixels, for its shape on the page. */
  readonly width: number;
  readonly height: number;
}

/**
 * Turns a picture file into one the library stores: a PNG or a JPEG, at most MAX_SIDE_PX on its longest side.
 * A PNG or JPEG already that size is kept byte for byte. Anything else the browser can decode is redrawn as a PNG.
 * A JPEG a phone saved sideways with an EXIF turn is redrawn upright, because a PDF ignores the EXIF turn.
 */
export async function prepareImage(file: Blob): Promise<PreparedImage> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const { width, height } = bitmap;
    const fits = Math.max(width, height) <= MAX_SIDE_PX;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const upright = file.type === "image/png" || (file.type === "image/jpeg" && jpegOrientation(bytes) === 1);
    if (fits && upright) return { bytes, type: file.type as ImageType, width, height };
    const ratio = Math.min(1, MAX_SIDE_PX / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const type: ImageType = file.type === "image/jpeg" ? "image/jpeg" : "image/png";
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.9));
    if (blob === null) throw new Error("The picture could not be read.");
    return { bytes: new Uint8Array(await blob.arrayBuffer()), type, width: canvas.width, height: canvas.height };
  } finally {
    bitmap.close();
  }
}

/**
 * The EXIF orientation of a JPEG, 1 to 8, where 1 is upright. A JPEG without the tag is upright.
 * See the TIFF 6.0 and EXIF 2.3 specifications for the layout read here.
 */
export function jpegOrientation(bytes: Uint8Array): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 2;
  while (offset + 4 <= view.byteLength && view.getUint8(offset) === 0xff) {
    const marker = view.getUint8(offset + 1);
    const length = view.getUint16(offset + 2);
    // Start of scan: the image data follows and no more metadata segments come.
    if (marker === 0xda) break;
    if (marker === 0xe1 && offset + 10 <= view.byteLength && view.getUint32(offset + 4) === 0x45786966) {
      return exifOrientation(view, offset + 10, Math.min(view.byteLength, offset + 2 + length)) ?? 1;
    }
    offset += 2 + length;
  }
  return 1;
}

function exifOrientation(view: DataView, tiff: number, end: number): number | undefined {
  if (tiff + 8 > end) return undefined;
  const little = view.getUint16(tiff) === 0x4949;
  const ifd = tiff + view.getUint32(tiff + 4, little);
  if (ifd + 2 > end) return undefined;
  const count = view.getUint16(ifd, little);
  for (let index = 0; index < count; index += 1) {
    const entry = ifd + 2 + index * 12;
    if (entry + 12 > end) return undefined;
    if (view.getUint16(entry, little) === 0x0112) {
      const value = view.getUint16(entry + 8, little);
      return value >= 1 && value <= 8 ? value : undefined;
    }
  }
  return undefined;
}

/** The first picture in a paste or a drop, if there is one. */
export function imageFileIn(data: DataTransfer | null): File | undefined {
  return [...(data?.files ?? [])].find((file) => file.type.startsWith("image/"));
}

export interface ImageCache {
  /** An object URL for a stored picture. Each picture is read from the library once. */
  readonly url: (name: string) => Promise<string>;
  readonly dispose: () => void;
}

export function createImageCache(library: Library, lectureId: string): ImageCache {
  const urls = new Map<string, Promise<string>>();
  return {
    url(name) {
      let url = urls.get(name);
      if (url === undefined) {
        url = library
          .getImage(lectureId, name)
          .then((bytes) => URL.createObjectURL(new Blob([bytes.slice()], { type: name.endsWith(".png") ? "image/png" : "image/jpeg" })));
        // A failed read is retried the next time the picture is drawn.
        url.catch(() => urls.delete(name));
        urls.set(name, url);
      }
      return url;
    },
    dispose() {
      for (const url of urls.values()) void url.then(URL.revokeObjectURL, () => undefined);
      urls.clear();
    },
  };
}
