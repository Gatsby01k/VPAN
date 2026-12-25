# VlaDDoS Network artwork

The active website reframes the original editorial artwork in `public/assets/editorial/`: ivory paper, black torn fabric, engraved gold, fuchsia thread and the original character.

## The film

The home page is one scene in six acts, drawn live by the stage in `src/stage/` (WebGL2, no library). Every picture it needs is in `public/assets/film/`, cut from the original plates; the same files dress the rest of the site in print. A `-s` copy is the light one: phones take it, and so do plain screens where the drawing stands no larger than the copy.

- `cover-cloth.webp` and `cover-group.webp`: the cover in print, the cloth and the boy with his wheel, for wide windows. `cover-tall.webp` is the upright one. The page shows them first and keeps them wherever the stage cannot run, and on a phone laid on its side, where the pinned scenes have no room. They are printed by the stage itself (`layer` in `src/stage/stage.ts`), so print them again when the drawing changes.
- `boy-sit.webp`: the original character without his background. His head, eyes and arm move in `src/stage/figure.ts`.
- `station-{1,2,3,5}.webp` and `arms.webp`: the five stations of an introduction along the cord. The page prints the same station files, so each is fetched once; the hands in print are `workspace/station-4-480.webp`.
- `wall-boy.webp`: the character with a spray can on the footer wall.
- `tear.webp`, `edge.webp`, `sheet.webp`, `window.webp`: the frayed edge where cream paper meets black cloth, as a strip for the stage, a repeating edge (`.torn`), and the frames of a torn sheet and a torn window (`src/cloth.css`).
- `paint.webp`, `bristles.webp` and `brush-{a,b}.webp`: the fuchsia paint, for the stage and for the stylesheets. `paint.webp` is a mask, not a picture: its brightness is the paint, and what blue has over green is the gold dust, because WebP keeps brightness finer than colour (`cloth.ts` reads it back). The two brushes end in dry streaks, so a stroke can stop in the middle of a page.
- `cord.webp`: one repeat of the braid. `weave.webp`: the cloth's weave.

The roulette, the ball, the cord and the chip have no pictures: they are modelled and engraved in code (`roulette.ts`, `cord.ts`, `engrave.ts`).

The link previews are the cover too: `public/assets/share/home.jpg` and `home-ru.jpg` are the stage at 1714 × 900 with the headline and the signature, reduced to 1200 × 630. `public/assets/editorial/share-card.jpg` is the English card at its former address, for previews that were cached before.

## Plates

- `public/assets/pages/`: the drawn covers of the inner pages, 1536, 1100 and 800 wide. They are saved at WebP quality 55 and 50 with the colour of thin lines raised by 70 % first: WebP stores colour at half size, and without that the gold nets turn grey.
- `hero.webp`: the original plate, 1586 × 992, with the character and the gold roulette. The film is cut from it. `hero-900.webp` gives the two medallions of the Payments 2030 scene their faces.
- `connection.webp`: the physical connection scene; also retained on About.
- `people.webp`: the knot and two-sided relationship composition.
- `exchange.webp`: the engraved V and thread behind the brief and inside the country medallions.
- `contact.webp`: the original character holding the thread on Contact.
- `paper.webp`: the repeating paper substrate.
- `counterpart-{clasps,doorway,map}-v1.jpg`: three ImageGen illustrations extending the original materials for the homepage partner folios. Each has a responsive `-600.jpg` sibling; the existing source plates are unchanged. See [the finishing notes and exact prompts](research/COUNTERPART_FINISHING_2026-11-18.md).
- `brief-doorway.webp` and `brief-clasps.webp` are 510px WebP versions of the doorway and clasp illustrations for the two brief covers.
- `public/assets/vladdos-signature-v2.webp`: the original signature. The header uses `public/assets/vladdos-signature-mask.webp` and an HTML caption.
- `public/favicon.svg`: the gold V monogram with the fuchsia thread on black, matching the editorial V-and-thread motif. `public/icons/thread.svg` keeps the former icon URL compatible.
- `public/favicon.ico`, `public/icons/vladdos-network-{16,32}.png` and `public/apple-touch-icon.png`: raster exports of the same native SVG for small browser icons and saved shortcuts. The HTML uses a versioned favicon URL to refresh the former circular icon.

Text, controls and forms remain live HTML. The site serves resized copies of selected source artwork. Market coverage and introductions are never implied by artwork or selection. Other historical identity assets remain in `research/legacy-assets`. Historical notes record provenance, not current business claims.

Typography is set in `src/system.css`, the two sheets of paper and cloth in `src/cloth.css`, and the scene in `src/stage/`. `research/COUNTERPART.md` describes the December 2026 edition that came before the film. Original asset preparation is recorded in `research/VLADDOS_EDITORIAL_DESIGN.md`.

An earlier homepage had a connection scene with the original braid texture on separate, constrained strand geometry. `connection-clean-v2.webp` supplies an ImageGen-edited clean plate only inside the narrow removal mask under the old cord; the surrounding composition comes from the unchanged original. The cord has bending stiffness, contact shadows and mouse dragging. The spool stays fixed and the circular endpoint links to the selected intake path. Reduced motion and unavailable graphics retain the source image. See `research/THREAD_MOTION.md` for the exact edit prompt, implementation and verification.

## Signs

One pen draws every small sign: change its lines in `scripts/draw-icons.mjs` and run the script. It writes `src/components/ink-paths.ts` for the signs beside words and `public/assets/tools.svg` for the six tools.

A direction (on, down, up, back, out of the site) stands after the words, held to the last of them. What a button does (download, print, copy, turn, add) stands before them.

## Field notebook

The library cover and reading lists use `public/assets/editorial/field-notebook-{240,480,960}.webp`. The small print accompanies suggested reading on mobile. The reference was `counterpart-map-v1-600.jpg`.

<details>
<summary>Built-in ImageGen prompt for the field notebook</summary>

Use case: stylized-concept. This input is a STYLE reference, not an edit target. Create a new original landscape 3:2 editorial plate for the VlaDDoS Network field notes library. Art direction: physical, sophisticated illustration blending crisp copperplate etching with tactile print still life. Extremely close overhead composition of ONE black linen field notebook, hand-bound with brilliant cerise/fuchsia thread in a distinct visible Japanese stab-binding stitch down its left spine, the upper cover half lifted, a few edges of buttery ivory deckle paper peeking out below. A fine engraved antique brass fountain pen laid diagonally across the black cloth and a single restrained gold guilloche rosette blind-stamped on the cover. The book fills the central 70 percent of the frame, tilted slightly clockwise, at a 20-degree angle to a side-lit, warm ivory paper work surface with delicate shadows. Corners of the surrounding frame are warm ivory paper, no hard vignetting. One loose tail of pink thread drifts onto the tabletop. Render rubbed gold, black fibers, paper layers and pink silken strands in exquisite ink-engraved detail, matching the reference's precision. The notebook is the hero; calm controlled editorial composition, no spray paint, no letters/text/numbers, no logos or watermark, no people, no compass, no map, no other objects, no website layout.

</details>
