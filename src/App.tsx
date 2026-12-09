import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  BarChart3, BookOpen, CalendarDays, ChevronDown, ClipboardList, Eye, EyeOff, GraduationCap, Home,
  LogOut, Settings, Ticket, type LucideIcon,
} from 'lucide-react';
import colegioImg from './assets/colegio.jpg';
import logoImg from './assets/LOGO.jpeg';
import { canAccessScreen, href, navigate, routes, useRoute, type Screen } from './navigation';
import { useSchoolStore } from './store';
import { roleLabels, type Account } from './types';
import { Field, Notice } from './ui';
import { FamilyScreen } from './screens/FamilyScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { HomeScreen, StudentsScreen, VacanciesScreen, RaffleScreen, ReportsScreen } from './screens/OverviewScreens';

const icons: Record<Screen, LucideIcon> = {
  inicio: Home, 'registro-familiar': ClipboardList,
  alumnos: GraduationCap, vacantes: BookOpen, rifa: Ticket, reportes: BarChart3, configuracion: Settings,
};

function Brand() {
  return <div className="brand">
    <span className="brand-mark">
      <img src={logoImg} alt="Logo Fe y Alegría" className="brand-logo" />
    </span>
    <div><strong>Sistema de matrícula</strong><span>Colegio Fe y Alegría</span></div>
  </div>;
}

function Login() {
  const signIn = useSchoolStore((state) => state.signIn);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = new FormData(event.currentTarget);
    setPending(true);
    const result = await signIn(String(fields.get('username')), String(fields.get('password')));
    setPending(false);
    if (result.ok) navigate('inicio');
    else setError(result.message);
  }
  return <main className="login">
    <div className="login-brand">
      <img src={colegioImg} alt="Instalaciones Colegio Fe y Alegría" className="login-bg-img" aria-hidden="true" />
      <div className="login-brand-overlay" aria-hidden="true" />
      <div className="login-brand-content">
        <Brand />
        <h1>Matrícula escolar</h1>
      </div>
    </div>
    <section className="login-content" aria-labelledby="login-title">
      <div className="login-card"><h2 id="login-title">Acceso al sistema</h2><p>Ingresa tus datos para continuar.</p>
        <form className="stack" onSubmit={submit} onChange={() => setError('')}>
          <Field label="Usuario"><input name="username" autoComplete="username" required autoFocus /></Field>
          <Field label="Contraseña">
            <div className="relative flex items-center">
              <input
                className="w-full pr-10"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
          </Field>
          {error && <Notice error>{error}</Notice>}
          <button className="primary" type="submit" disabled={pending}>Iniciar sesión</button>
        </form>
      </div>
    </section>
  </main>;
}

function Shell({ screen, account, children }: { screen: Screen; account: Account; children: ReactNode }) {
  const { activeYear, data, selectYear, signOut } = useSchoolStore();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');
  const title = routes.find(([id]) => id === screen)?.[1];
  return <div className="shell">
    <a className="skip-link" href="#contenido" onClick={(event) => {
      event.preventDefault();
      document.getElementById('contenido')?.focus();
    }}>Ir al contenido</a>
    <aside className="sidebar">
      <Brand />
      <nav aria-label="Menú principal">{routes.filter(([id]) => canAccessScreen(id, account.role)).map(([id, label]) => {
        const Icon = icons[id];
        return <a key={id} href={href(id)} aria-current={id === screen ? 'page' : undefined}>
          <Icon size={18} aria-hidden="true" /><span>{label}</span>
        </a>;
      })}</nav>
      <button type="button" className="logout" disabled={signingOut} onClick={async () => {
        setSigningOut(true);
        const result = await signOut();
        setSigningOut(false);
        if (result.ok) navigate('inicio');
        else setError(result.message);
      }}>
        <LogOut size={18} aria-hidden="true" /> Cerrar sesión
      </button>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <div className="breadcrumb"><span>Gestión escolar</span><span aria-hidden="true">/</span><strong>{title}</strong></div>
        <div className="top-actions">
          <label className="year-control"><CalendarDays size={17} aria-hidden="true" />
            <span>Año escolar</span>
            <select value={activeYear} onChange={(event) => {
              selectYear(Number(event.target.value));
              navigate(screen);
            }}>{Object.keys(data).map(Number).sort((a, b) => b - a).map((year) =>
              <option key={year} value={year}>{year}</option>)}</select>
            <ChevronDown size={15} className="year-chevron" aria-hidden="true" />
          </label>
          <div className="user-pill"><span className="avatar" aria-hidden="true">{account.username.slice(0, 2).toUpperCase()}</span>
            <div className="min-w-0 max-w-44"><strong className="block truncate">{account.username}</strong><small>{roleLabels[account.role]}</small></div>
          </div>
        </div>
      </header>
      <main id="contenido" className="content" tabIndex={-1}>
        {error && <div className="mb-4"><Notice error>{error}</Notice></div>}{children}
      </main>
    </div>
  </div>;
}

export default function App() {
  const { account, activeYear, data, loading, refresh } = useSchoolStore();
  const { screen: requested, id } = useRoute();
  useEffect(() => {
    void refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [refresh]);
  if (loading) return <main className="grid min-h-screen place-items-center"><p role="status">Cargando matrícula…</p></main>;
  if (!account) return <Login />;
  const allowed = canAccessScreen(requested, account.role);
  const screen = allowed ? requested : 'inicio';
  const year = data[activeYear];
  let content: ReactNode;
  switch (screen) {
    case 'inicio': content = <HomeScreen year={year} />; break;
    case 'registro-familiar': content = <FamilyScreen year={year} familyId={id} />; break;
    case 'alumnos': content = <StudentsScreen year={year} data={data} />; break;
    case 'vacantes': content = <VacanciesScreen year={year} />; break;
    case 'rifa': content = <RaffleScreen year={year} />; break;
    case 'reportes': content = <ReportsScreen year={year} />; break;
    case 'configuracion': content = <SettingsScreen year={year} />; break;
  }
  return <Shell screen={screen} account={account}>
    {!allowed && <div className="mb-4"><Notice error>Configuración está disponible para administradores.</Notice></div>}
    <div key={[activeYear, screen, id].join(':')}>{content}</div>
  </Shell>;
}
