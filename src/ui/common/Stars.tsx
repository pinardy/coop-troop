/** Three stars, as many of them lit as there are. */
export const Stars = ({ n, label = `${n} of 3 stars` }: { n: number; label?: string }) => (
  <span className="stars small" aria-label={label}>
    {[1, 2, 3].map((i) => <span key={i} className={i <= n ? "on" : ""}>★</span>)}
  </span>
);
