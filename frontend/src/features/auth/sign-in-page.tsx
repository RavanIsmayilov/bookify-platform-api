import { useMutation } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type { FormEvent } from 'react';
import { login } from '@/api/organization';
import { session } from '@/api/session';
import { DEMO_CREDENTIALS } from '@/demo/credentials';
import { Button } from '@/ui/button';
import { Field } from '@/ui/field';
import { ErrorNotice } from '@/ui/notice';
import { WeekPattern } from './week-pattern';

const initial = import.meta.env.VITE_DEMO ? DEMO_CREDENTIALS : { email: '', password: '' };

export function SignInPage() {
  const navigate = useNavigate();
  const signIn = useMutation({
    mutationFn: login,
    onSuccess: ({ tokens }) => {
      session.set(tokens);
      return navigate({ to: '/' });
    },
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    signIn.mutate({ email: String(form.get('email')), password: String(form.get('password')) });
  };

  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,520px)_1fr]">
      <form onSubmit={submit} className="grid content-center gap-5 px-6 py-12 sm:px-14">
        <p className="font-bold font-display text-[27px] tracking-tight">Bookify</p>
        <h1 className="mb-3 font-display font-semibold text-5xl leading-none tracking-[-0.03em] sm:text-6xl">
          Open your week
        </h1>
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          defaultValue={initial.email}
          required
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          defaultValue={initial.password}
          required
        />
        <ErrorNotice error={signIn.error} />
        <Button type="submit" busy={signIn.isPending} className="mt-1 justify-self-start">
          Sign in
        </Button>
      </form>
      <WeekPattern />
    </main>
  );
}
