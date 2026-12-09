// A row of stars that fills as the child earns them. `total` slots, `filled`
// of them lit; the newest lit star pops in (CSS). Stays understated - quiet
// delight, in keeping with Alight's calm aesthetic.

const STAR = "M12 2l2.9 6.2 6.8.8-5 4.6 1.3 6.7L12 17.8 5.9 21l1.3-6.7-5-4.6 6.8-.8z";

export function StarMeter({ total, filled }: { total: number; filled: number }) {
  return (
    <div className="kid-stars" role="img" aria-label={`${filled} of ${total} stars`}>
      {Array.from({ length: total }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" className={`kid-star${i < filled ? " is-on" : ""}`}>
          <path d={STAR} />
        </svg>
      ))}
    </div>
  );
}
