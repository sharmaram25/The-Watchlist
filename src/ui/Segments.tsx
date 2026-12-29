interface Props<K extends string> {
  label: string;
  /** The empty key is the "any" choice, and always comes first. */
  options: Record<K, string>;
  value: K;
  onChange: (value: K) => void;
}

/** A single-choice switch. Real radio inputs, so arrow keys and screen readers work. */
export const Segments = <K extends string>({ label, options, value, onChange }: Props<K>) => (
  <div class="segments" role="radiogroup" aria-label={label}>
    {(Object.entries(options) as [K, string][]).sort(([a], [b]) => +!b - +!a).map(([key, text]) => (
      <label key={key}>
        <input type="radio" name={label} checked={key === value} onChange={() => onChange(key)} />
        <span>{text}</span>
      </label>
    ))}
  </div>
);
