import Link from 'next/link';
import { Auth } from './modals';
import './auth.css';

export function Landing() {
  return <div className="landing"  style={{
        backgroundImage: "url('/hero4.png')",
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@300,400;500;600;700&display=swap" />
    <header className="top font-regular text-sm"  style={{ fontFamily: 'Inter, sans-serif', fontWeight: 300 }}>
      <Link href="/" className="logo"><img src="/logo.png" alt="" width="26" height="26" /> Paysplit</Link>
      <nav className="mid" aria-label="Site"><a href="#about">About PaySplit</a><a href="#blog">Blog</a><a href="#contact">Contact</a></nav>
      <Auth />
    </header>
    <section
      className="hero mt-10"
     
    >
      <div className="relative top-0"><h1>We automate<br />salary partitions<br />that ignite<br />financial clarity.</h1>
        <div className="stores">
      <span className="flex items-center gap-2">
        <img src="/apple.png" alt="" className="w-1 h-2" />
        <span>
          <small className="block">Download on the</small>
          App Store
        </span>
      </span>

      <span className="flex items-center gap-1 rounded-lg">
        <img src="/play.png" alt="" className="size-4" />
        <span>
          <small className="block">Download on the</small>
          Google Play
        </span>
      </span>
    </div>

        </div>
    </section>
  </div>;
}
