import { useQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { useState } from 'react';
import { customersQuery } from '@/api/customers';
import { CustomerForm } from '@/features/shared/customer-form';
import { plural } from '@/lib/format';
import { useDebounced } from '@/lib/use-debounced';
import { Button } from '@/ui/button';
import { Field } from '@/ui/field';
import { Modal } from '@/ui/modal';
import { EmptyNotice, ErrorNotice, Loading } from '@/ui/notice';
import { Page } from '@/ui/page';
import { Pager } from '@/ui/pager';
import { CustomerDialog } from './customer-dialog';
import { CustomerList } from './customer-list';

const route = getRouteApi('/shell/customers');

export default function CustomersPage() {
  const { customer, page = 1 } = route.useSearch();
  const navigate = route.useNavigate();
  const [text, setText] = useState('');
  const [adding, setAdding] = useState(false);
  const search = useDebounced(text.trim());
  const { data, error } = useQuery(customersQuery(search, search ? 1 : page));

  const open = (id?: string) =>
    navigate({ search: (previous) => ({ ...previous, customer: id }), resetScroll: false });

  return (
    <Page
      title="Customers"
      intro={
        data && (
          <p>
            {search
              ? `${plural(data.meta.totalItems, 'match', 'matches')} for “${search}”.`
              : `${plural(data.meta.totalItems, 'person', 'people')} on your list.`}
          </p>
        )
      }
      aside={<Button onClick={() => setAdding(true)}>Add customer</Button>}
    >
      <div className="mb-6 max-w-md">
        <Field
          label="Find someone"
          type="search"
          placeholder="Name, phone or email"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      <ErrorNotice error={error} />
      {!data && !error && <Loading label="Loading customers" />}
      {data?.data.length === 0 && (
        <EmptyNotice>Nobody matches. Check the spelling or add a new customer.</EmptyNotice>
      )}
      {data && (
        <>
          <CustomerList customers={data.data} onOpen={open} />
          <Pager
            meta={data.meta}
            onChange={(next) => navigate({ search: (previous) => ({ ...previous, page: next }) })}
          />
        </>
      )}
      {customer && <CustomerDialog id={customer} onClose={() => open()} />}
      {adding && (
        <Modal title="Add a customer" onClose={() => setAdding(false)}>
          <CustomerForm onSaved={() => setAdding(false)} onCancel={() => setAdding(false)} />
        </Modal>
      )}
    </Page>
  );
}
