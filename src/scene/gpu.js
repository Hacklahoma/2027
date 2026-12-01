// Is there a real graphics chip to draw the 3D scenes with?
//
// probeGpu() asks once, before any scene starts, with WebGL's own "fail if this would be slow" flag
// (failIfMajorPerformanceCaveat): no context means software rendering or a GPU the browser has
// blocklisted, and the page shows still images instead. The answer, and the chip's name, are kept
// for the closing scene: asking later can stall, because the browser has to finish every frame
// already queued first, which on a machine without a real GPU takes seconds.
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;
let probed = null;

const readName = (gl) => {
  try {
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  } catch { return ''; }
};

/** { ok, name }: ok is false without WebGL, with software rendering, or on a blocklisted GPU. */
export function probeGpu() {
  if (probed) return probed;
  let ok = false, name = '';
  try {
    if (/[?&]still\b/.test(location.search)) throw 0;   // ?still: see the still-image version of the page
    const c = document.createElement('canvas');
    const opts = { failIfMajorPerformanceCaveat: true, antialias: false, depth: false };
    const gl = c.getContext('webgl2', opts) || c.getContext('webgl', opts);
    if (gl) {
      name = readName(gl);
      ok = !SOFTWARE.test(name);
      gl.getExtension('WEBGL_lose_context')?.loseContext();   // give the context straight back
    }
  } catch { ok = false; }
  probed = { ok, name };
  return probed;
}

/** Note the chip from a scene's own context (if the probe never ran). */
export function noteGpu(gl) {
  if (probed || !gl) return;
  const name = readName(gl);
  probed = { ok: !SOFTWARE.test(name), name };
}

export const gpuName = () => probed?.name ?? null;
export const softwareGpu = () => probed ? !probed.ok : false;
