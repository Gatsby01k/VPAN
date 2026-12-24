import type { Mat4 } from './math.ts';

/* A thin layer over WebGL2: programs with their uniforms, meshes, textures and a multisampled
   target. Every resource belongs to the context, so losing the canvas frees them all. */
export type Gl = WebGL2RenderingContext;
export type Uniform = number | readonly number[] | Float32Array | WebGLTexture;

export const attribute = { position: 0, normal: 1, uv: 2 } as const;

/** Gives the page a chance to answer the reader between two heavy steps. */
export const breathe = (ms = 0) => new Promise<void>((done) => setTimeout(done, ms));

/** A drawing decoded away from the page's own thread, just as the card wants it. */
export async function loadPicture(url: string): Promise<ImageBitmap | HTMLImageElement> {
  try {
    const drawing = await (await fetch(url)).blob();
    return await createImageBitmap(drawing, { premultiplyAlpha: 'premultiply' });
  } catch {
    // An older browser decodes it like any other picture of the page.
    const picture = new Image();
    picture.decoding = 'async';
    picture.src = url;
    await picture.decode();
    return picture;
  }
}

function compile(gl: Gl, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

/* Programs whose driver may still be at work on them. */
const building = new WeakMap<Gl, { handle: WebGLProgram; ready: () => unknown }[]>();

/** Lets the driver finish its programs on its own threads, then gets to know each of them, one at a
    time. Without this the first frame would hold the page until the last program is built. */
export async function programsReady(gl: Gl) {
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const limit = performance.now() + 5000;
  for (const { handle, ready } of building.get(gl) ?? []) {
    while (
      parallel &&
      performance.now() < limit &&
      !gl.isContextLost() &&
      !gl.getProgramParameter(handle, parallel.COMPLETION_STATUS_KHR)
    )
      await breathe(12);
    ready();
    await breathe();
  }
  building.delete(gl);
}

export function createProgram(gl: Gl, vertex: string, fragment: string) {
  const handle = gl.createProgram();
  const head = '#version 300 es\nprecision highp float;\nprecision highp int;\n';
  const shaders = [
    compile(gl, gl.VERTEX_SHADER, head + vertex),
    compile(gl, gl.FRAGMENT_SHADER, head + fragment),
  ];
  for (const shader of shaders) gl.attachShader(handle, shader);
  gl.linkProgram(handle);
  let uniforms: Map<string, { at: WebGLUniformLocation; type: number; unit: number }> | undefined;
  // Reading the link status waits for the driver, so it is put off until the first use.
  const ready = () => {
    if (uniforms) return uniforms;
    if (!gl.getProgramParameter(handle, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error(
        [gl.getProgramInfoLog(handle), ...shaders.map((s) => gl.getShaderInfoLog(s))]
          .filter(Boolean)
          .join('\n'),
      );
    uniforms = new Map();
    let unit = 0;
    const count = gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(handle, i)!;
      const at = gl.getUniformLocation(handle, info.name);
      if (!at) continue;
      const sampler = info.type === gl.SAMPLER_2D;
      uniforms.set(info.name.replace(/\[0\]$/, ''), {
        at,
        type: info.type,
        unit: sampler ? unit++ : 0,
      });
    }
    return uniforms;
  };
  building.set(gl, [...(building.get(gl) ?? []), { handle, ready }]);
  return {
    handle,
    /** Selects the program and sets its uniforms by name; names it does not use are skipped. */
    use(values: Record<string, Uniform>) {
      const known = ready();
      gl.useProgram(handle);
      for (const name in values) {
        const uniform = known.get(name);
        if (!uniform) continue;
        const value = values[name];
        const { at, type, unit } = uniform;
        if (type === gl.SAMPLER_2D) {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, value as WebGLTexture);
          gl.uniform1i(at, unit);
        } else if (type === gl.FLOAT) {
          if (typeof value === 'number') gl.uniform1f(at, value);
          else gl.uniform1fv(at, value as Float32Array);
        } else if (type === gl.FLOAT_VEC2) gl.uniform2fv(at, value as Float32Array);
        else if (type === gl.FLOAT_VEC3) gl.uniform3fv(at, value as Float32Array);
        else if (type === gl.FLOAT_VEC4) gl.uniform4fv(at, value as Float32Array);
        else if (type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(at, false, value as Mat4);
        else if (type === gl.INT) gl.uniform1i(at, value as number);
      }
    },
  };
}

export type Geometry = {
  position: Float32Array;
  normal: Float32Array;
  uv: Float32Array;
  index: Uint16Array | Uint32Array;
};
export type Mesh = ReturnType<typeof createMesh>;
export function createMesh(gl: Gl, geometry: Geometry) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buffers = (['position', 'normal', 'uv'] as const).map((name) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, geometry[name], gl.STATIC_DRAW);
    gl.enableVertexAttribArray(attribute[name]);
    gl.vertexAttribPointer(attribute[name], name === 'uv' ? 2 : 3, gl.FLOAT, false, 0, 0);
    return buffer;
  });
  const index = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geometry.index, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  const type = geometry.index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
  const count = geometry.index.length;
  return {
    draw(instances = 1) {
      gl.bindVertexArray(vao);
      if (instances > 1) gl.drawElementsInstanced(gl.TRIANGLES, count, type, 0, instances);
      else gl.drawElements(gl.TRIANGLES, count, type, 0);
    },
    dispose() {
      for (const buffer of [...buffers, index]) gl.deleteBuffer(buffer);
      gl.deleteVertexArray(vao);
    },
  };
}

type TextureOptions = { repeat?: boolean | 'mirror'; mipmaps?: boolean; premultiply?: boolean };
export function createTexture(
  gl: Gl,
  source: TexImageSource,
  { repeat = false, mipmaps = true, premultiply = true }: TextureOptions = {},
) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  // Pictures read from their top left corner, like the page they come from.
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
  if ('close' in source) source.close();
  const wrap = repeat === 'mirror' ? gl.MIRRORED_REPEAT : repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
  );
  if (mipmaps) {
    gl.generateMipmap(gl.TEXTURE_2D);
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }
  return texture;
}

/** Numbers a vertex shader reads by row: the points of a cord. */
export function createDataTexture(gl: Gl, width: number, height: number) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, width, height);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return {
    texture,
    write(row: number, data: Float32Array) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, data.length / 4, 1, gl.RGBA, gl.FLOAT, data);
    },
  };
}
