/* The cover is as tall as the note on it, and its drawing stands on its foot. When a receipt longer
   than the form takes the form's place, the paper gets longer at the foot only: the note stays where
   it was, and by `--cover-rest` so do the tear and the drawing (film.css, stage/film.ts). Called
   while the receipt still has the form's height; answers how to let the cover go. */
export function holdCover(letter: HTMLElement) {
  const note = letter.closest<HTMLElement>('.cover-note');
  const cover = note?.closest<HTMLElement>('.world-cover');
  if (!note || !cover) return;
  const [top, rest] = [note.offsetTop, cover.offsetHeight];
  note.style.marginTop = top + 'px';
  cover.style.setProperty('--cover-rest', rest + 'px');
  const windowSize = () => cover.clientWidth + getComputedStyle(cover).minHeight;
  const size = windowSize();
  const letGo = () => {
    note.style.marginTop = '';
    cover.style.removeProperty('--cover-rest');
    removeEventListener('resize', resized);
  };
  // An address bar that slides away changes neither side, so the cover keeps still on a phone.
  const resized = () => {
    if (windowSize() !== size) letGo();
  };
  addEventListener('resize', resized);
  return letGo;
}
