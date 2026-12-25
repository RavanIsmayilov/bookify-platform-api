export interface BarRow {
  id: string;
  label: string;
  value: number;
  text: string;
  color: string;
}

export function BarList({ rows }: { rows: BarRow[] }) {
  const sorted = [...rows].sort((a, b) => b.value - a.value);
  const max = sorted[0]?.value || 1;
  return (
    <ul className="grid gap-4">
      {sorted.map(({ id, label, value, text, color }) => (
        <li key={id}>
          <div className="mb-1.5 flex justify-between gap-4">
            <span className="font-medium">{label}</span>
            <span className="tabular-nums">{text}</span>
          </div>
          <div
            className="h-5 min-w-1 rounded-r-md"
            style={{ width: `${(value / max) * 100}%`, background: color }}
          />
        </li>
      ))}
    </ul>
  );
}
