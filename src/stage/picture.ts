/** A drawing that is already decoded: the frame that first shows it does not wait for it. */
export type Drawing = ImageBitmap | HTMLImageElement;

/** A drawing decoded away from the page's own thread, just as the card wants it. */
export async function loadPicture(url: string): Promise<Drawing> {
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
