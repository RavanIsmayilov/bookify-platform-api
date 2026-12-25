import type { ReactNode } from 'react';

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      className="size-5 shrink-0"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export const ChevronLeft = () => (
  <Icon>
    <path d="m12 4-6 6 6 6" />
  </Icon>
);

export const ChevronRight = () => (
  <Icon>
    <path d="m8 4 6 6-6 6" />
  </Icon>
);

export const ChevronDown = () => (
  <Icon>
    <path d="m5 8 5 5 5-5" />
  </Icon>
);

export const Check = () => (
  <Icon>
    <path d="m4 10.5 4 4 8-9" />
  </Icon>
);

export const Close = () => (
  <Icon>
    <path d="m5 5 10 10M15 5 5 15" />
  </Icon>
);
