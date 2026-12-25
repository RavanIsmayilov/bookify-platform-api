import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { createBooking, fetchSlots } from '@/api/bookings';
import { branchesQuery, servicesQuery, staffQuery } from '@/api/organization';
import type { Customer, Slot } from '@/api/types';
import { useWorkspace } from '@/app/workspace';
import { serviceColor } from '@/lib/color';
import { Button } from '@/ui/button';
import { Modal } from '@/ui/modal';
import { ErrorNotice } from '@/ui/notice';
import { Select } from '@/ui/select';
import { CustomerPicker } from './customer-picker';
import { SlotPicker } from './slot-picker';
import { useBookingMutation } from './use-booking-mutation';

export interface BookingDraft {
  staffId?: string;
  branchId?: string;
  date?: string;
  startsAt?: number;
  customer?: Customer;
}

const ANYONE = 'anyone';

export function NewBookingDialog({ draft, onClose }: { draft: BookingDraft; onClose: () => void }) {
  const { zone } = useWorkspace();
  const branches = useQuery(branchesQuery).data ?? [];
  const services = useQuery(servicesQuery).data ?? [];
  const team = (useQuery(staffQuery).data ?? []).filter(({ isBookable }) => isBookable);
  const [branchChoice, setBranch] = useState(draft.branchId);
  const [serviceChoice, setService] = useState<string>();
  const [staffChoice, setStaff] = useState(draft.staffId ?? ANYONE);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(draft.customer ?? null);
  const attempt = useRef(crypto.randomUUID());

  const specialist = team.find(({ id }) => id === staffChoice);
  const offered = specialist
    ? services.filter(({ id }) =>
        specialist.serviceAssignments.some(({ serviceId }) => serviceId === id),
      )
    : services;
  const branchId = branchChoice ?? specialist?.branchAssignments[0]?.branchId ?? branches[0]?.id;
  const serviceId = offered.find(({ id }) => id === serviceChoice)?.id ?? offered[0]?.id;

  const save = useBookingMutation(submit, onClose);

  function submit() {
    if (!branchId || !serviceId || !slot || !customer) {
      return Promise.reject(new Error('Pick a time and a customer first.'));
    }
    return createBooking(
      {
        branchId,
        serviceId,
        staffId: slot.staffId,
        customerId: customer.id,
        startAt: slot.startAt,
      },
      attempt.current,
    );
  }

  const change = (apply: (value: string) => void) => (value: string) => {
    apply(value);
    setSlot(null);
    attempt.current = crypto.randomUUID();
  };

  return (
    <Modal title="New booking" onClose={onClose}>
      <div className="grid gap-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Service"
            value={serviceId ?? ''}
            options={offered.map(({ id, name, color }) => ({
              value: id,
              label: name,
              color: serviceColor(color),
            }))}
            onChange={change(setService)}
          />
          <Select
            label="With"
            value={staffChoice}
            options={[
              { value: ANYONE, label: 'Anyone free' },
              ...team.map(({ id, displayName }) => ({ value: id, label: displayName })),
            ]}
            onChange={change(setStaff)}
          />
          {branches.length > 1 && (
            <Select
              label="Where"
              value={branchId ?? ''}
              options={branches.map(({ id, name }) => ({ value: id, label: name }))}
              onChange={change(setBranch)}
            />
          )}
        </div>
        {branchId && serviceId && (
          <SlotPicker
            key={`${branchId}-${serviceId}-${staffChoice}`}
            fetcher={fetchSlots}
            branchId={branchId}
            serviceId={serviceId}
            staffId={specialist?.id}
            zone={zone}
            initialDate={draft.date}
            preferredStart={draft.startsAt}
            value={slot}
            onChange={setSlot}
          />
        )}
        <CustomerPicker value={customer} onChange={setCustomer} />
        <ErrorNotice error={save.error} />
        <Button
          className="justify-self-start"
          disabled={!slot || !customer}
          busy={save.isPending}
          onClick={() => save.mutate(undefined)}
        >
          Save booking
        </Button>
      </div>
    </Modal>
  );
}
