import { Link, Outlet, useLocation } from 'react-router-dom';
import { Backdrop } from './Backdrop';
import { CompareIcon, ScanIcon, SearchIcon, UserIcon } from './icons';

const TABS = [
  { to: '/', label: 'Scan', icon: <ScanIcon />, also: /^\/(?:check|results|compare)/ },
  { to: '/explore', label: 'Explore', icon: <SearchIcon />, also: /^\/lessons/ },
  { to: '/abroad', label: 'Abroad', icon: <CompareIcon />, also: null },
  { to: '/me', label: 'Me', icon: <UserIcon />, also: /^\/privacy/ },
];

const isCurrent = (t: (typeof TABS)[number], path: string) =>
  path === t.to || (t.to !== '/' && path.startsWith(`${t.to}/`)) || Boolean(t.also?.test(path));

export function Shell() {
  const { pathname } = useLocation();
  return (
    <div className="shell">
      <Backdrop />
      <nav className="tabs" aria-label="Main">
        <div className="brand">ingrii</div>
        {TABS.map((t) => (
          <Link key={t.to} to={t.to} className="tab" aria-current={isCurrent(t, pathname) ? 'page' : undefined}>
            {t.icon}
            {t.label}
          </Link>
        ))}
      </nav>
      <main>
        <p className="testbar">
          <b>Test version.</b> Not reviewed yet, so always check the pack.
        </p>
        <Outlet />
      </main>
    </div>
  );
}
