# VlaDDoS Network artwork

The active website reframes the original editorial artwork in `public/assets/editorial/`: ivory paper, black torn fabric, engraved gold, fuchsia thread and the original character.

- The cover uses the original character and gold roulette in `hero.webp`, with responsive copies at `hero-580.webp` and `hero-900.webp`. The SVG overlay anchors the cord to the original eyelet and the live ticket controls.
- Three small canvas layers draw the portrait, wheel and chip over the cover. Keep the same crop across image sizes. The portrait and wheel sample the original 1586 × 992 plate, with the wheel centred at (903, 717). `hero-chip.ts` draws the striped chip, brass V and reverse star at (1010, 456).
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

See `research/COUNTERPART.md` for current typography, materials and interactions. Original asset preparation is recorded in `research/VLADDOS_EDITORIAL_DESIGN.md`.

The homepage connection scene uses the original braid texture on separate, constrained strand geometry. `connection-clean-v2.webp` supplies an ImageGen-edited clean plate only inside the narrow removal mask under the old cord; the surrounding composition comes from the unchanged original. The cord has bending stiffness, contact shadows and mouse dragging. The spool stays fixed and the circular endpoint links to the selected intake path. Reduced motion and unavailable graphics retain the source image. See `research/THREAD_MOTION.md` for the exact edit prompt, implementation and verification.

## Field notebook

The library cover and reading lists use `public/assets/editorial/field-notebook-{240,480,960}.webp`. The small print accompanies suggested reading on mobile. The reference was `counterpart-map-v1-600.jpg`.

<details>
<summary>Built-in ImageGen prompt for the field notebook</summary>

Use case: stylized-concept. This input is a STYLE reference, not an edit target. Create a new original landscape 3:2 editorial plate for the VlaDDoS Network field notes library. Art direction: physical, sophisticated illustration blending crisp copperplate etching with tactile print still life. Extremely close overhead composition of ONE black linen field notebook, hand-bound with brilliant cerise/fuchsia thread in a distinct visible Japanese stab-binding stitch down its left spine, the upper cover half lifted, a few edges of buttery ivory deckle paper peeking out below. A fine engraved antique brass fountain pen laid diagonally across the black cloth and a single restrained gold guilloche rosette blind-stamped on the cover. The book fills the central 70 percent of the frame, tilted slightly clockwise, at a 20-degree angle to a side-lit, warm ivory paper work surface with delicate shadows. Corners of the surrounding frame are warm ivory paper, no hard vignetting. One loose tail of pink thread drifts onto the tabletop. Render rubbed gold, black fibers, paper layers and pink silken strands in exquisite ink-engraved detail, matching the reference's precision. The notebook is the hero; calm controlled editorial composition, no spray paint, no letters/text/numbers, no logos or watermark, no people, no compass, no map, no other objects, no website layout.

</details>
