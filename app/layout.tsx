import { Arimo, Inter } from 'next/font/google';
import './globals.css';

const arimo = Arimo({ subsets: ['latin'], variable: '--font-arimo' });
const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata = { title: 'PaySplit', description: 'Split your salary automatically' };
export const viewport = { width: 'device-width', initialScale: 1 };
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body className={`${arimo.variable} ${inter.variable}`}>{children}</body></html>;
}
