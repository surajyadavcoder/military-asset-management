import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', roles: ['ADMIN', 'BASE_COMMANDER', 'LOGISTICS_OFFICER'] },
  { to: '/purchases', label: 'Purchases', roles: ['ADMIN', 'BASE_COMMANDER', 'LOGISTICS_OFFICER'] },
  { to: '/transfers', label: 'Transfers', roles: ['ADMIN', 'BASE_COMMANDER', 'LOGISTICS_OFFICER'] },
  { to: '/assignments', label: 'Assignments', roles: ['ADMIN', 'BASE_COMMANDER'] },
  { to: '/expenditures', label: 'Expenditures', roles: ['ADMIN', 'BASE_COMMANDER'] },
  { to: '/users', label: 'User Management', roles: ['ADMIN'] },
  { to: '/audit-logs', label: 'Audit Logs', roles: ['ADMIN'] },
];

export default function Sidebar() {
  const { user, logout } = useAuth();

  return (
    <aside className="w-64 shrink-0 bg-[var(--color-brand)] text-white flex flex-col h-screen sticky top-0">
      <div className="px-5 py-5 border-b border-white/10">
        <h1 className="text-lg font-semibold leading-tight">Military Asset<br />Management</h1>
      </div>
      <nav className="flex-1 overflow-y-auto py-3">
        {NAV_ITEMS.filter((item) => item.roles.includes(user?.role)).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `block px-5 py-2.5 text-sm font-medium transition-colors ${
                isActive ? 'bg-white/15 border-l-4 border-[var(--color-accent)]' : 'hover:bg-white/5 border-l-4 border-transparent'
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="px-5 py-4 border-t border-white/10 text-sm">
        <p className="font-medium">{user?.name}</p>
        <p className="text-white/60 text-xs mb-3">{user?.role?.replace('_', ' ')}</p>
        <button
          onClick={logout}
          className="w-full text-left text-xs font-semibold text-white/80 hover:text-white bg-white/10 hover:bg-white/20 rounded px-3 py-2 transition-colors"
        >
          Log out
        </button>
      </div>
    </aside>
  );
}
