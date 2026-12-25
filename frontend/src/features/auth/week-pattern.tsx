const COLUMNS = [
  { id: 'monday', blocks: ['mint 1', 'sand 1', 'pink 2', 'sand 1', 'ochre 3', 'sand 2'] },
  { id: 'tuesday', blocks: ['sand 1', 'lavender 2', 'pink 2', 'sand 2', 'mint 1', 'ochre 2'] },
  { id: 'wednesday', blocks: ['ochre 3', 'sand 2', 'mint 1', 'pink 2', 'lavender 2'] },
  { id: 'thursday', blocks: ['sand 2', 'pink 2', 'mint 1', 'lavender 2', 'sand 3'] },
  { id: 'friday', blocks: ['mint 1', 'sand 2', 'ochre 3', 'pink 2', 'sand 1', 'lavender 1'] },
];

export function WeekPattern() {
  return (
    <div aria-hidden="true" className="hidden grid-cols-5 gap-3 p-6 lg:grid">
      {COLUMNS.map(({ id, blocks }) => (
        <div key={id} className="flex flex-col gap-3">
          {blocks.map((block, index) => {
            const [color, weight] = block.split(' ');
            return (
              <span
                key={`${id}-${index.toString()}`}
                className="rounded-3xl"
                style={{ background: `var(--color-${color})`, flexGrow: weight }}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}
