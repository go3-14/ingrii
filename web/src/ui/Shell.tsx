import { NavLink, Outlet } from 'react-router-dom';
import { Backdrop } from './Backdrop';
import { BookIcon, ClockIcon, ScanIcon, UserIcon } from './icons';

const TABS = [
  { to: '/', label: 'Scan', icon: <ScanIcon />, end: true },
  { to: '/history', label: 'History', icon: <ClockIcon />, end: false },
  { to: '/learn', label: 'Learn', icon: <BookIcon />, end: false },
  { to: '/profile', label: 'Profile', icon: <UserIcon />, end: false },
];

export function Shell() {
  return (
    <div className="shell">
      <Backdrop />
      <nav className="tabs" aria-label="Main">
        <div className="brand">ingrii</div>
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className="tab">
            {t.icon}
            {t.label}
          </NavLink>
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
