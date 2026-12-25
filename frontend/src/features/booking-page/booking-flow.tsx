import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  holdSlot,
  publicServicesQuery,
  publicSlots,
  publicStaffQuery,
  releaseHold,
} from '@/api/public';
import type { BookingReceipt, Branch, HoldReceipt, Slot } from '@/api/types';
import { SlotPicker } from '@/features/shared/slot-picker';
import { Button } from '@/ui/button';
import { ErrorNotice } from '@/ui/notice';
import { Select } from '@/ui/select';
import { ContactStep } from './contact-step';
import { ServiceChoice } from './service-choice';

interface Props {
  slug: string;
  branches: Branch[];
  onBooked: (receipt: BookingReceipt) => void;
}

const ANYONE = 'anyone';

export function BookingFlow({ slug, branches, onBooked }: Props) {
  const [branchId, setBranchId] = useState(branches[0]?.id ?? '');
  const [serviceId, setServiceId] = useState('');
  const [staffId, setStaffId] = useState(ANYONE);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [held, setHeld] = useState<HoldReceipt | null>(null);
  const services = useQuery(publicServicesQuery(slug, branchId));
  const staff = useQuery(publicStaffQuery(slug, branchId, serviceId));
  const [fetcher] = useState(() => publicSlots(slug));
  const branch = branches.find(({ id }) => id === branchId);
  const service = services.data?.find(({ id }) => id === serviceId);

  const hold = useMutation({
    mutationFn: (choice: Slot) =>
      holdSlot(slug, {
        branchId,
        serviceId,
        staffId: choice.staffId,
        startAt: choice.startAt,
      }),
    onSuccess: setHeld,
    onError: () => setSlot(null),
  });

  const reset = (apply: () => void) => {
    apply();
    setSlot(null);
    hold.reset();
  };

  const goBack = () => {
    if (held) releaseHold(slug, held.token).catch(() => undefined);
    setHeld(null);
    setSlot(null);
  };

  if (held && slot && service && branch) {
    return (
      <ContactStep
        slug={slug}
        hold={held}
        slot={slot}
        service={service}
        branch={branch}
        onBack={goBack}
        onBooked={onBooked}
      />
    );
  }

  return (
    <>
      <h1 className="mt-2 mb-8 font-display font-semibold text-5xl leading-none tracking-[-0.03em] sm:text-6xl">
        Book a visit
      </h1>
      <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-14">
        <div className="grid content-start gap-5">
          {branches.length > 1 && (
            <Select
              label="Where"
              value={branchId}
              options={branches.map(({ id, name }) => ({ value: id, label: name }))}
              onChange={(id) =>
                reset(() => {
                  setBranchId(id);
                  setServiceId('');
                  setStaffId(ANYONE);
                })
              }
            />
          )}
          <ServiceChoice
            services={services.data ?? []}
            value={serviceId}
            onChange={(id) =>
              reset(() => {
                setServiceId(id);
                setStaffId(ANYONE);
              })
            }
          />
        </div>
        <div className="grid content-start gap-5">
          {!serviceId && <p className="text-muted lg:pt-9">Choose a service to see free times.</p>}
          {serviceId && (
            <>
              <Select
                label="With"
                value={staffId}
                options={[
                  { value: ANYONE, label: 'Anyone free' },
                  ...(staff.data ?? []).map(({ id, displayName }) => ({
                    value: id,
                    label: displayName,
                  })),
                ]}
                onChange={(id) => reset(() => setStaffId(id))}
              />
              <SlotPicker
                key={`${branchId}-${serviceId}-${staffId}`}
                fetcher={fetcher}
                branchId={branchId}
                serviceId={serviceId}
                staffId={staffId === ANYONE ? undefined : staffId}
                zone={branch?.timezone ?? 'UTC'}
                value={slot}
                onChange={setSlot}
              />
              <ErrorNotice error={hold.error} />
              <Button
                className="justify-self-start"
                disabled={!slot}
                busy={hold.isPending}
                onClick={() => slot && hold.mutate(slot)}
              >
                Continue
              </Button>
            </>
          )}
        </div>
      </div>
    </>
  );
}
