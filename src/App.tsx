import { useState, type FormEvent, type ReactNode } from 'react';
import {
  BarChart3, BookOpen, CalendarDays, ChevronDown, ClipboardList, Eye, EyeOff, GraduationCap, Home,
  LogOut, Settings, Ticket, type LucideIcon,
} from 'lucide-react';
import colegioImg from './assets/colegio.jpg';
import logoImg from './assets/LOGO.jpeg';
import { DEMO } from './mock';
import { href, navigate, routes, useRoute, type Screen } from './navigation';
import { useSchoolStore } from './store';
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
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const result = signIn(String(fields.get('username')), String(fields.get('password')));
    if (result.ok) navigate('inicio');
    else setError(result.message);
  }
  return <main className="login">
    <div className="login-brand">
      <img src={colegioImg} alt="Instalaciones Colegio Fe y Alegría" className="login-bg-img" aria-hidden="true" />
      <div className="login-brand-overlay" aria-hidden="true" />
      <div className="login-brand-content">
        <Brand />
        <div>
          <p className="eyebrow">Gestión escolar</p>
          <h1>Matrícula escolar</h1>
          <p>Gestiona fichas familiares, vacantes y matrículas por año escolar.</p>
        </div>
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
          <button className="primary" type="submit">Iniciar sesión</button>
        </form>
        <div className="demo-box"><strong>Credenciales de demostración</strong><div>Usuario <code>{DEMO.user}</code></div>
          <div>Contraseña <code>{DEMO.password}</code></div></div>
      </div>
    </section>
  </main>;
}

function Shell({ screen, children }: { screen: Screen; children: ReactNode }) {
  const { activeYear, data, selectYear, signOut } = useSchoolStore();
  const title = routes.find(([id]) => id === screen)?.[1];
  return <div className="shell">
    <a className="skip-link" href="#contenido" onClick={(event) => {
      event.preventDefault();
      document.getElementById('contenido')?.focus();
    }}>Ir al contenido</a>
    <aside className="sidebar">
      <Brand />
      <nav aria-label="Menú principal">{routes.map(([id, label]) => {
        const Icon = icons[id];
        return <a key={id} href={href(id)} aria-current={id === screen ? 'page' : undefined}>
          <Icon size={18} aria-hidden="true" /><span>{label}</span>
        </a>;
      })}</nav>
      <button type="button" className="logout" onClick={() => { signOut(); navigate('inicio'); }}>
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
          <div className="user-pill"><span className="avatar" aria-hidden="true">MC</span>
            <div><strong>{DEMO.name}</strong><small>Directivo</small></div>
          </div>
        </div>
      </header>
      <main id="contenido" className="content" tabIndex={-1}>{children}</main>
    </div>
  </div>;
}

export default function App() {
  const { signedIn, activeYear, data } = useSchoolStore();
  const { screen, id } = useRoute();
  if (!signedIn) return <Login />;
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
  return <Shell screen={screen}><div key={[activeYear, screen, id].join(':')}>{content}</div></Shell>;
}
