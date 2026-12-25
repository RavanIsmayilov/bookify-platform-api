import { useQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { useState } from 'react';
import { publicBranchesQuery, publicOrganizationQuery } from '@/api/public';
import type { BookingReceipt } from '@/api/types';
import { DemoNote } from '@/app/demo-note';
import { BookingFlow } from './booking-flow';
import { BookingSuccess } from './booking-success';

const route = getRouteApi('/book/$slug');

export default function BookingPage() {
  const { slug } = route.useParams();
  const organization = useQuery(publicOrganizationQuery(slug));
  const branches = useQuery(publicBranchesQuery(slug));
  const [receipt, setReceipt] = useState<BookingReceipt | null>(null);

  if (organization.error) {
    return (
      <main className="grid min-h-dvh place-content-center px-6 text-center">
        <h1 className="font-display font-semibold text-4xl tracking-tight">
          This booking page doesn’t exist
        </h1>
        <p className="mt-3 text-body">Check the link with the clinic or salon that sent it.</p>
      </main>
    );
  }
  if (!organization.data || !branches.data) return null;

  return (
    <>
      {import.meta.env.VITE_DEMO && <DemoNote />}
      <main className="mx-auto max-w-5xl px-5 py-8 lg:py-12">
        <p className="font-semibold">{organization.data.name}</p>
        {receipt ? (
          <BookingSuccess
            receipt={receipt}
            zone={organization.data.timezone}
            onAgain={() => setReceipt(null)}
          />
        ) : (
          <BookingFlow slug={slug} branches={branches.data} onBooked={setReceipt} />
        )}
      </main>
    </>
  );
}
