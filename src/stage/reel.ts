import { createMesh, createProgram, createTexture, type Gl } from './gl.ts';
import type { View } from './materials.ts';
import { ramp, translation } from './math.ts';
import { grid } from './shapes.ts';

/* The names of the markets, printed on a drum behind the wheel. When the wheel clicks into the next
   pocket the drum rolls by one name, so the word turns away like a reel and the next one comes up.
   The page keeps the same words as text, in the same place. */

export type Lettering = {
  /** Each word with the size the page gives it, in CSS pixels: a long name is set smaller. */
  words: readonly { text: string; size: number }[];
  /** Where every word begins in the window, and the height of its middle. */
  x: number;
  y: number;
  /** The size of the largest word: it sets the drum. */
  size: number;
  /** The font as the page sets it; the letter spacing is a share of the size. */
  font: { family: string; weight: string; style: string; spacing: number };
};

const vertex = /* glsl */ `
layout(location = 0) in vec3 aPosition;
layout(location = 2) in vec2 aUv;
uniform mat4 uViewProject;
uniform mat4 uModel;
uniform vec4 uReel;   // half the width, the drum's radius, the word's angle, the arc it takes
out vec2 vUv;
out float vFace;
void main() {
  float a = uReel.z + aPosition.y * uReel.w;
  vUv = aUv;
  vFace = cos(a);
  vec3 p = vec3(aPosition.x * 2. * uReel.x, sin(a) * uReel.y, (cos(a) - 1.) * uReel.y);
  gl_Position = uViewProject * (uModel * vec4(p, 1.));
}`;
const fragment = /* glsl */ `
in vec2 vUv;
in float vFace;
uniform sampler2D uWord;
uniform vec3 uInk;
uniform float uAlpha;
out vec4 colour;
void main() {
  float a = texture(uWord, vUv).r * smoothstep(.12, .6, vFace) * uAlpha;
  colour = vec4(uInk * mix(.35, 1., smoothstep(.3, .95, vFace)) * a, a);
}`;

/** The arc between two names on the drum. */
const apart = 1.3;
const tallness = 1.42;

export function createReel(gl: Gl) {
  const program = createProgram(gl, vertex, fragment);
  const strip = createMesh(gl, grid(1, 24));
  const printed = new Map<string, { texture: WebGLTexture; width: number }>();
  let press = '';
  const pen = document.createElement('canvas').getContext('2d')!;

  const print = (
    { text: word, size }: Lettering['words'][number],
    { size: largest, font }: Lettering,
    pixel: number,
  ) => {
    const known = printed.get(word);
    if (known) return known;
    const face = `${font.style} ${font.weight} ${size * pixel}px ${font.family}`;
    const spacing = `${font.spacing * size * pixel}px`;
    pen.font = face;
    pen.letterSpacing = spacing;
    const width = Math.ceil(pen.measureText(word).width + size * pixel * 0.24);
    pen.canvas.width = width;
    pen.canvas.height = Math.ceil(largest * tallness * pixel);
    pen.fillStyle = '#000';
    pen.fillRect(0, 0, width, pen.canvas.height);
    pen.fillStyle = '#fff';
    pen.font = face;
    pen.letterSpacing = spacing;
    pen.textAlign = 'center';
    pen.textBaseline = 'alphabetic';
    // The word hangs by the middle of its small letters, so capitals and tails share the drum.
    pen.fillText(
      word,
      width / 2 + (font.spacing * size * pixel) / 2,
      pen.canvas.height / 2 + size * pixel * 0.3,
    );
    const made = {
      texture: createTexture(gl, pen.canvas, { premultiply: false }),
      width: width / pixel,
    };
    printed.set(word, made);
    return made;
  };

  return {
    /** Draws the drum turned to `value`: a whole number shows one word to the reader. */
    draw(
      view: View,
      letters: Lettering,
      window: readonly [number, number],
      value: number,
      ink: readonly number[],
      alpha = 1,
    ) {
      const pixel = Math.min(2, view.pixel);
      const key = [
        letters.size.toFixed(1),
        letters.words[0]?.text,
        letters.font.family,
        pixel,
      ].join();
      if (key !== press) {
        for (const { texture } of printed.values()) gl.deleteTexture(texture);
        printed.clear();
        press = key;
      }
      const radius = letters.size * 1.02;
      for (let i = Math.floor(value - 0.95); i <= Math.ceil(value + 0.95); i++) {
        const word = letters.words[i];
        if (!word) continue;
        const angle = (value - i) * apart;
        // At rest only one name faces the reader; its neighbours have turned away.
        const seen = 1 - ramp(0.7, 1.2, Math.abs(angle));
        if (!seen) continue;
        const { texture, width } = print(word, letters, pixel);
        // The strip has a margin round the word; the word itself starts on the line.
        const middle = letters.x - word.size * 0.12 + width / 2;
        program.use({
          uViewProject: view.viewProject,
          uModel: translation(middle - window[0] / 2, window[1] / 2 - letters.y, 0),
          uReel: [width / 2, radius, angle, (letters.size * tallness) / radius],
          uWord: texture,
          uInk: ink,
          uAlpha: alpha * seen,
        });
        strip.draw();
      }
    },
  };
}
