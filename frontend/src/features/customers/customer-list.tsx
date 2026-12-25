import type { Customer } from '@/api/types';
import { fullName } from '@/lib/format';

interface Props {
  customers: Customer[];
  onOpen: (id: string) => void;
}

const TINTS = ['bg-mint', 'bg-lavender', 'bg-ochre', 'bg-pink'];

function tintFor(name: string) {
  const sum = [...name].reduce((total, letter) => total + letter.charCodeAt(0), 0);
  return TINTS[sum % TINTS.length];
}

export function CustomerList({ customers, onOpen }: Props) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {customers.map((customer) => (
        <li key={customer.id}>
          <button
            type="button"
            onClick={() => onOpen(customer.id)}
            className="flex w-full items-center gap-4 rounded-block bg-sand/60 p-3 text-left transition-colors hover:bg-sand"
          >
            <span
              aria-hidden="true"
              className={`grid size-12 shrink-0 place-content-center rounded-xl font-display font-semibold text-xl ${tintFor(fullName(customer))}`}
            >
              {customer.firstName.charAt(0)}
            </span>
            <span className="min-w-0">
              <strong className="block truncate font-display font-semibold text-lg leading-tight">
                {fullName(customer)}
              </strong>
              <span className="block truncate text-muted">
                {customer.phone ?? customer.email ?? 'No contact details'}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
