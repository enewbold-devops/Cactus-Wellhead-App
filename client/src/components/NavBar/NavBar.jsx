import { NavLink, useLocation } from 'react-router-dom';

const NAV_TABS = [
  { path: '/',        label: 'Submit MTR',  exact: true },
  { path: '/status',  label: 'Case Status'              },
  { path: '/cms',     label: 'CMS Lookup'               },
  { path: '/history', label: 'History'                  },
];

export default function NavBar() {
  const location = useLocation();

  function isActive(tab) {
    if (tab.exact) return location.pathname === tab.path;
    return location.pathname.startsWith(tab.path);
  }

  return (
    <header className="nav-bar">
      <div className="nav-logo">
        {/* Replace src with actual logo asset when available */}
        {/* <img src="/logo.png" alt="Business Logo" /> */}
      </div>
      <nav className="nav-tabs" role="tablist">
        {NAV_TABS.map(tab => (
          <NavLink
            key={tab.path}
            to={tab.path}
            className={`nav-tab${isActive(tab) ? ' active' : ''}`}
            role="tab"
            aria-selected={isActive(tab)}
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
    </header>
  );
}
