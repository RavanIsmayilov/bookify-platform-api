import type { Customer } from '@/api/types';
import type { DemoState } from './state';

export interface ContactInput {
  firstName: string;
  lastName: string;
  phone?: string;
  email?: string;
}

export function addCustomer(state: DemoState, input: ContactInput): Customer {
  const known = state.customers.find(({ phone }) => phone !== null && phone === input.phone);
  if (known) return known;
  const customer: Customer = {
    id: crypto.randomUUID(),
    firstName: input.firstName,
    lastName: input.lastName,
    phone: input.phone ?? null,
    email: input.email ?? null,
    notes: null,
  };
  state.customers.push(customer);
  return customer;
}
