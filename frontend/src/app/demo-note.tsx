import { resetDemo } from '@/demo/storage';

export function DemoNote() {
  return (
    <p className="bg-pine px-5 py-2 text-center text-sm text-white">
      This is a demo with made-up people. Changes stay in your browser.{' '}
      <button type="button" className="underline underline-offset-2" onClick={resetDemo}>
        Start over
      </button>
    </p>
  );
}
