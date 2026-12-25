import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { createCustomer } from '@/api/customers';
import type { Customer } from '@/api/types';
import { Button } from '@/ui/button';
import { ErrorNotice } from '@/ui/notice';
import { type ContactErrors, ContactFields, readContact } from './contact-fields';

interface Props {
  onSaved: (customer: Customer) => void;
  onCancel: () => void;
}

export function CustomerForm({ onSaved, onCancel }: Props) {
  const client = useQueryClient();
  const [errors, setErrors] = useState<ContactErrors>({});
  const save = useMutation({
    mutationFn: createCustomer,
    onSuccess: (customer) => {
      client.invalidateQueries({ queryKey: ['customers'] });
      onSaved(customer);
    },
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { contact, errors: found } = readContact(event.currentTarget);
    setErrors(found);
    if (contact) save.mutate(contact);
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <ContactFields errors={errors} />
      <ErrorNotice error={save.error} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" busy={save.isPending}>
          Add customer
        </Button>
        <Button variant="quiet" onClick={onCancel}>
          Back
        </Button>
      </div>
    </form>
  );
}
