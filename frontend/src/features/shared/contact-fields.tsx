import { z } from 'zod';
import { Field } from '@/ui/field';

const contactSchema = z.object({
  firstName: z.string().trim().min(1, 'Enter a first name').max(60),
  lastName: z.string().trim().min(1, 'Enter a last name').max(60),
  phone: z
    .string()
    .transform((value) => value.replace(/[\s()-]/g, ''))
    .pipe(z.string().regex(/^\+\d{8,15}$/, 'Start with + and the country code')),
  email: z
    .union([z.literal(''), z.email('Check the email address')])
    .transform((value) => value || undefined),
});

export type Contact = z.infer<typeof contactSchema>;
export type ContactErrors = Partial<Record<keyof Contact, string>>;

export function readContact(form: HTMLFormElement): { contact?: Contact; errors: ContactErrors } {
  const result = contactSchema.safeParse(Object.fromEntries(new FormData(form)));
  if (result.success) return { contact: result.data, errors: {} };
  const { fieldErrors } = z.flattenError(result.error);
  return {
    errors: Object.fromEntries(
      Object.entries(fieldErrors).map(([field, messages]) => [field, messages?.[0]]),
    ),
  };
}

export function ContactFields({ errors }: { errors: ContactErrors }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field
        label="First name"
        name="firstName"
        autoComplete="given-name"
        error={errors.firstName}
      />
      <Field label="Last name" name="lastName" autoComplete="family-name" error={errors.lastName} />
      <Field
        label="Phone"
        name="phone"
        type="tel"
        autoComplete="tel"
        placeholder="+994 50 123 45 67"
        error={errors.phone}
      />
      <Field
        label="Email (optional)"
        name="email"
        type="email"
        autoComplete="email"
        error={errors.email}
      />
    </div>
  );
}
