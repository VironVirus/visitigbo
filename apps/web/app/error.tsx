'use client';
import { Button } from '../components/ui/button';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-xl p-4">
      <h2 className="text-xl font-bold">Something went wrong</h2>
      <p className="mt-2">Please try loading this page again.</p>
      <Button className="mt-4" onClick={reset} type="button">
        Try again
      </Button>
    </div>
  );
}
