/* How wide a line runs before the browser has set it: a rough width for each letter, in em. That is
   enough to let type run as large as its line allows; the stylesheet scales it for each face. */
const narrow = /[ fijlrtIJ.,:;!?'’()«»\-іїІЇ\u00a0]/;
const wide = /[mwMWшщжмюыфШЩЖМЮЫФ]/;
const capital = /[A-ZА-ЯЁ]/;

export function lineWidth(text: string) {
  let em = 0;
  for (const letter of text) {
    if (narrow.test(letter)) em += 0.3;
    else if (wide.test(letter)) em += 0.78;
    else em += capital.test(letter) ? 0.66 : 0.5;
  }
  return em;
}
