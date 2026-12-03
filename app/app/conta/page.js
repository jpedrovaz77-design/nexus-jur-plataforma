import { requireClient } from '@/lib/guard';
import AccountPage from '@/components/AccountPage';
export const metadata = { title: 'Minha conta' };
export default async function Conta() { return <AccountPage s={await requireClient()} />; }
