import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { customersQuery } from '@/api/customers';
import type { Customer } from '@/api/types';
import { fullName } from '@/lib/format';
import { useDebounced } from '@/lib/use-debounced';
import { Button } from '@/ui/button';
import { Field } from '@/ui/field';
import { ErrorNotice } from '@/ui/notice';
import { CustomerForm } from './customer-form';

interface Props {
  value: Customer | null;
  onChange: (customer: Customer | null) => void;
}

const SUGGESTIONS = 4;

export function CustomerPicker({ value, onChange }: Props) {
  const [text, setText] = useState('');
  const [adding, setAdding] = useState(false);
  const search = useDebounced(text.trim());
  const { data, error } = useQuery({
    ...customersQuery(search, 1, SUGGESTIONS),
    enabled: !value && !adding,
  });

  if (value) {
    return (
      <div className="flex items-center justify-between gap-4 rounded-block bg-mint py-2 pr-2 pl-4">
        <span className="font-semibold">{fullName(value)}</span>
        <Button variant="quiet" onClick={() => onChange(null)}>
          Change
        </Button>
      </div>
    );
  }

  if (adding) {
    return <CustomerForm onSaved={onChange} onCancel={() => setAdding(false)} />;
  }

  return (
    <div className="grid gap-2">
      <Field
        label="Customer"
        type="search"
        placeholder="Name, phone or email"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <ErrorNotice error={error} />
      <ul className="flex flex-wrap gap-1.5">
        {data?.data.map((customer) => (
          <li key={customer.id}>
            <button
              type="button"
              onClick={() => onChange(customer)}
              className="min-h-11 rounded-xl bg-sand px-4 hover:bg-sand-deep"
            >
              {fullName(customer)}
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="min-h-11 px-3 font-semibold underline underline-offset-4"
          >
            Add someone new
          </button>
        </li>
      </ul>
    </div>
  );
}
