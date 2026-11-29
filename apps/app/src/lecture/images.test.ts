import { describe, expect, it } from "vitest";
import { jpegOrientation } from "./images";

/** The start of a JPEG with one EXIF entry, the orientation tag, in the given byte order. */
function jpegWithOrientation(orientation: number, little: boolean): Uint8Array {
  const tiff = new DataView(new ArrayBuffer(26));
  tiff.setUint16(0, little ? 0x4949 : 0x4d4d);
  tiff.setUint16(2, 42, little);
  tiff.setUint32(4, 8, little);
  tiff.setUint16(8, 1, little);
  tiff.setUint16(10, 0x0112, little);
  tiff.setUint16(12, 3, little);
  tiff.setUint32(14, 1, little);
  tiff.setUint16(18, orientation, little);
  const exif = [0x45, 0x78, 0x69, 0x66, 0, 0, ...new Uint8Array(tiff.buffer)];
  const length = exif.length + 2;
  return Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, length >> 8, length & 255, ...exif, 0xff, 0xda, 0, 2]);
}

describe("jpegOrientation", () => {
  it("reads a phone photo's sideways turn in either byte order", () => {
    expect(jpegOrientation(jpegWithOrientation(6, true))).toBe(6);
    expect(jpegOrientation(jpegWithOrientation(8, false))).toBe(8);
  });

  it("reads an upright tag as upright", () => {
    expect(jpegOrientation(jpegWithOrientation(1, true))).toBe(1);
  });

  it("treats a JPEG with no EXIF segment as upright", () => {
    expect(jpegOrientation(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xda, 0, 2]))).toBe(1);
  });

  it("treats a cut-off EXIF segment as upright instead of failing", () => {
    expect(jpegOrientation(jpegWithOrientation(6, true).slice(0, 20))).toBe(1);
  });
});
