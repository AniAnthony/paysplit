export async function Flash({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  return <>{ok && <p role="status" className="flash">{ok}</p>}{error && <p role="alert" className="flash bad">{error}</p>}</>;
}
