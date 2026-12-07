import type {ReactNode} from 'react';
import Providers from './providers';
import './style.css';
export const metadata={title:'LendLoop',description:'Borrow what you need. Lend what you don’t.'};
export default function Layout({children}:{children:ReactNode}){return <html lang="en"><body><Providers>{children}</Providers></body></html>}
