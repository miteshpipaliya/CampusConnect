import Link from 'next/link';
import {BrandMark} from '../brand-mark';
import {ProductIntro} from '../marketing/product-intro';
import {brand} from '@/config/brand';
import {AuthForm} from './auth-form';
export function AuthShell({mode}:{mode:'login'|'register'|'reset'}){return <main className="sale-auth"><header className="sale-header"><Link href="/" className="sale-brand"><BrandMark/>{brand.name}</Link><nav aria-label="Account navigation"><Link href="/login">Sign in</Link><Link className="sale-outline" href="/register">Create account</Link></nav></header><div className="sale-layout"><div className="sale-mobile-intro"><span className="sale-eyebrow">YOUR PEOPLE. YOUR SPACE.</span><h2>{brand.tagline}</h2><p>{brand.description}</p></div><ProductIntro/><AuthForm mode={mode}/></div><footer className="sale-footer"><span>{brand.name} · Your people. Your space.</span><Link href="/terms">Terms of Service</Link><Link href="/privacy">Privacy Policy</Link><Link href="/community-guidelines">Community guidelines</Link></footer></main>}
