import { Dialog } from '@base-ui/react/dialog';
import type { ReactNode } from 'react';
import { IconButton } from './icon-button';
import { Close } from './icons';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function Modal({ title, onClose, children }: Props) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 bg-pine/55" />
        <Dialog.Viewport className="fixed inset-0 grid items-end overflow-y-auto sm:place-items-center sm:p-6">
          <Dialog.Popup className="w-full animate-pop rounded-t-3xl bg-canvas p-6 sm:max-w-xl sm:rounded-3xl sm:p-8">
            <header className="mb-5 flex items-start justify-between gap-4">
              <Dialog.Title className="font-display font-semibold text-3xl leading-tight tracking-tight">
                {title}
              </Dialog.Title>
              <Dialog.Close render={<IconButton label="Close" className="-mt-1 -mr-2 shrink-0" />}>
                <Close />
              </Dialog.Close>
            </header>
            {children}
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
