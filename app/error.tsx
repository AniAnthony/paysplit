'use client';
export default function Err({ reset }: { reset: () => void }) {
  return <main className="narrow"><h1>Something went wrong</h1><p>Your money records are safe. Please try again.</p><button onClick={reset}>Try again</button></main>;
}
