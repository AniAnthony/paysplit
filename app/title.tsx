import Link from 'next/link';
export const Title = ({ name, children }: { name: string; children?: React.ReactNode }) =>
  <div className="title"><div><h1>{name}</h1><p><Link href="/dashboard">Dashboard</Link> / <span>{name}</span></p></div>{children}</div>;
