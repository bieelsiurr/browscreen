import { CompressedCubeTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, type CompressedTexture } from "three";
import { data, high, low, side } from "./reflejos";

let made: CompressedCubeTexture | undefined;
/** Reflejos de estudio ya calculados, con el formato que PMREM deja en la gráfica. Los comparten todas las escenas. */
export function reflections() {
  if (made) return made;
  const text = atob(data), count = text.length / 2, levels = Math.log2(side) - 2, faces: { width: number; height: number; data: Uint16Array }[][] = [[], [], [], [], [], []], one = DataUtils.toHalfFloat(1);
  let at = 0, step = 0;
  for (let level = 0; level < levels; level++) for (const face of faces) {
    const size = side >> level, pixels = new Uint16Array(size * size * 4);
    for (let i = 0; i < pixels.length; i += 4, at++) {
      step = (step + text.charCodeAt(at) + (text.charCodeAt(count + at) << 8)) & 4095;
      pixels[i] = pixels[i + 1] = pixels[i + 2] = DataUtils.toHalfFloat(2 ** (low + (step / 4095) * (high - low))); pixels[i + 3] = one;
    }
    face.push({ width: size, height: size, data: pixels });
  }
  // «Compressed» es solo la forma de Three de aceptar los niveles ya hechos: los datos van sin comprimir.
  made = new CompressedCubeTexture(faces.map((mipmaps) => ({ width: side, height: side, mipmaps })) as unknown as CompressedTexture[], RGBAFormat as never, HalfFloatType);
  made.minFilter = LinearMipmapLinearFilter; made.magFilter = LinearFilter; made.needsUpdate = true;
  (made as CompressedCubeTexture & { isPMREMTexture: boolean }).isPMREMTexture = true;
  return made;
}
