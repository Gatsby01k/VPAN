/** The two frayed edges of a black section: the cloth hangs over the paper above and below it. */
export function TornEdges() {
  return (
    <>
      <i className="torn" data-at="head" aria-hidden="true" />
      <i className="torn" data-at="foot" aria-hidden="true" />
    </>
  );
}
