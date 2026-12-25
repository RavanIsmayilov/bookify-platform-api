import type { PageMeta } from '@/api/types';
import { IconButton } from './icon-button';
import { ChevronLeft, ChevronRight } from './icons';

interface Props {
  meta: PageMeta;
  onChange: (page: number) => void;
}

export function Pager({ meta, onChange }: Props) {
  if (meta.totalPages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-6 flex items-center gap-2">
      <IconButton
        label="Previous page"
        disabled={meta.page <= 1}
        onClick={() => onChange(meta.page - 1)}
      >
        <ChevronLeft />
      </IconButton>
      <span className="tabular-nums">
        Page {meta.page} of {meta.totalPages}
      </span>
      <IconButton
        label="Next page"
        disabled={meta.page >= meta.totalPages}
        onClick={() => onChange(meta.page + 1)}
      >
        <ChevronRight />
      </IconButton>
    </nav>
  );
}
