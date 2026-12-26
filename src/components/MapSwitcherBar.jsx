import { Link, useLocation } from 'react-router-dom';

const MAP_ROUTES = [
  { path: '/maps', label: 'GLOBAL ORBIT', dot: '#66d9ff' },
  { path: '/paradis-map', label: 'PARADIS', dot: '#ff2a2a' },
  { path: '/marley-map', label: 'MARLEY', dot: '#00ffff' },
  { path: '/mideast-map', label: 'MID-EAST', dot: '#ffaa00' },
  { path: '/hizuru-map', label: 'HIZURU', dot: '#c084fc' },
];

export default function MapSwitcherBar({ onNavigate, activePathOverride }) {
  const { pathname } = useLocation();
  const effectivePath = activePathOverride || pathname;

  const handleClick = (e, path) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
      return;
    }
    if (path === effectivePath) {
      e.preventDefault();
    }
  };

  return (
    <nav className="aot-map-switcher interactive" aria-label="Tactical Map Switcher">
      {MAP_ROUTES.map((item) => {
        const active = effectivePath === item.path;
        return (
          <Link
            key={item.path}
            to={item.path}
            onClick={(e) => handleClick(e, item.path)}
            className={`aot-map-tab${active ? ' active' : ''}`}
            style={{ '--tab-dot': item.dot }}
          >
            <span className="aot-map-dot" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
