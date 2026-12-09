import { useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import { money, occupancy } from '../domain';
import { levels } from '../mock';
import { readLocalSchoolData, useSchoolStore } from '../store';
import { roleLabels, type FeeConcept, type Level, type Result, type Role, type SchoolYear, type Section } from '../types';
import { ConfirmAction, DataTable, Field, Notice, Page, Panel, type Confirmation } from '../ui';

const blankSection: Section = { id: '', level: 'Inicial', grade: '', name: '', capacity: 0 };
const blankConcept: FeeConcept = { id: '', name: '', amount: 0, levels: [...levels] };

function Feedback({ result }: { result: Result | null }) {
  return result && <div className="mb-4"><Notice error={!result.ok}>{result.ok ? 'Cambios guardados.' : result.message}</Notice></div>;
}

function Years() {
  const { data, activeYear, addYear, selectYear } = useSchoolStore();
  const [result, setResult] = useState<Result | null>(null);
  const [pending, setPending] = useState(false);
  return <Panel title="Años escolares">
    <p className="mb-4 text-muted">Las fichas y matrículas se gestionan por año. Al iniciar sesión se abre el más reciente.</p>
    <form className="toolbar" onSubmit={async (event) => {
      event.preventDefault();
      if (pending) return;
      const year = Number(new FormData(event.currentTarget).get('year'));
      setPending(true);
      const response = await addYear(year);
      setPending(false);
      if (response.ok) selectYear(year);
      else setResult(response);
    }}>
      <Field label="Nuevo año"><input name="year" placeholder="Ej. 2028" type="number" min="2000" max="9999" required /></Field>
      <button type="submit" className="primary" disabled={pending}><Plus size={16} /> Añadir año</button>
    </form>
    <Feedback result={result} />
    <ul className="divide-y divide-line">{Object.values(data).sort((a, b) => b.year - a.year).map((item) =>
      <li key={item.year} className="flex items-center justify-between gap-3 py-3">
        <span>{item.year} · {item.sections.length} secciones</span>
        {item.year === activeYear ? <strong className="text-brand">Año seleccionado</strong>
          : <button className="text-link" onClick={() => selectYear(item.year)}>Seleccionar {item.year}</button>}
      </li>)}</ul>
  </Panel>;
}

function Sections({ year }: { year: SchoolYear }) {
  const save = useSchoolStore((state) => state.saveSection);
  const [draft, setDraft] = useState<Section | null>(null);
  const [capacity, setCapacity] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [pending, setPending] = useState(false);
  function edit(item: Section) {
    setDraft({ ...item }); setCapacity(item.id ? String(item.capacity) : ''); setResult(null);
  }
  return <Panel title={'Grados y secciones · ' + year.year}>
    <Feedback result={result} />
    {draft ? <form className="stack mb-4" onSubmit={async (event) => {
      event.preventDefault();
      if (pending) return;
      setPending(true);
      const response = await save(year.year, { ...draft, capacity: Number(capacity) });
      setPending(false);
      setResult(response);
      if (response.ok) setDraft(null);
    }}>
      <div className="form-grid">
        <Field label="Nivel"><select value={draft.level} onChange={(e) => setDraft({ ...draft, level: e.target.value as Level })}>
          {levels.map((level) => <option key={level}>{level}</option>)}</select></Field>
        <Field label="Grado"><input required value={draft.grade} placeholder="Ej. 1.º" onChange={(e) => setDraft({ ...draft, grade: e.target.value })} /></Field>
        <Field label="Sección"><input required value={draft.name} placeholder="Ej. A" onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
        <Field label="Capacidad máxima"><input required value={capacity} type="number" min={draft.id ? occupancy(year, draft.id) : 0} step="1"
          onChange={(e) => setCapacity(e.target.value)} /></Field>
      </div>
      <div className="flex gap-2"><button className="primary" type="submit" disabled={pending}>Guardar sección</button>
        <button type="button" className="secondary" onClick={() => setDraft(null)}>Cancelar</button></div>
    </form> : <button className="secondary mb-4" onClick={() => edit(blankSection)}><Plus size={16} /> Añadir sección</button>}
    {!!year.sections.length && <DataTable headers={['Nivel', 'Grado', 'Sección', 'Capacidad', 'Matriculados', 'Acción']}>{year.sections.map((item) =>
      <tr key={item.id}><td>{item.level}</td><td>{item.grade}</td><td>{item.name}</td><td>{item.capacity}</td><td>{occupancy(year, item.id)}</td>
        <td><button className="text-link" onClick={() => edit(item)}>Editar</button></td></tr>)}</DataTable>}
  </Panel>;
}

function Concepts({ year }: { year: SchoolYear }) {
  const { saveConcept, setRaffleAmount } = useSchoolStore();
  const [draft, setDraft] = useState<FeeConcept | null>(null);
  const [amount, setAmount] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [raffleResult, setRaffleResult] = useState<Result | null>(null);
  const [pending, setPending] = useState(false);
  function edit(item: FeeConcept) {
    setDraft({ ...item }); setAmount(item.id ? (item.amount / 100).toFixed(2) : ''); setResult(null);
  }
  return <>
    <Panel title={'Conceptos de pago · ' + year.year}>
      <Feedback result={result} />
      {draft ? <form className="stack mb-4" onSubmit={async (event) => {
        event.preventDefault();
        if (pending) return;
        setPending(true);
        const response = await saveConcept(year.year, { ...draft, amount: Math.round(Number(amount) * 100) });
        setPending(false);
        setResult(response);
        if (response.ok) setDraft(null);
      }}>
        <div className="form-grid">
          <Field label="Concepto"><input required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
          <Field label="Importe (S/)"><input required value={amount} type="number" step="0.01" min="0.01" onChange={(e) => setAmount(e.target.value)} /></Field>
        </div>
        <fieldset className="flex flex-wrap gap-3"><legend className="mb-2 text-sm font-semibold">Niveles a los que aplica</legend>
          {levels.map((level) => <label key={level} className="flex items-center gap-1.5">
            <input type="checkbox" checked={draft.levels.includes(level)} onChange={(e) =>
              setDraft({ ...draft, levels: e.target.checked ? [...draft.levels, level] : draft.levels.filter((item) => item !== level) })} /> {level}
          </label>)}
        </fieldset>
        <div className="flex gap-2"><button className="primary" type="submit" disabled={pending}>Guardar concepto</button>
          <button className="secondary" type="button" onClick={() => setDraft(null)}>Cancelar</button></div>
      </form> : <button className="secondary mb-4" onClick={() => edit(blankConcept)}><Plus size={16} /> Añadir concepto</button>}
      {!!year.concepts.length && <DataTable headers={['Concepto por alumno', 'Niveles', 'Importe', 'Acción']}>{year.concepts.map((item) =>
        <tr key={item.id}><td>{item.name}</td><td>{item.levels.join(', ')}</td><td>{money(item.amount)}</td>
          <td><button className="text-link" onClick={() => edit(item)}>Editar</button></td></tr>)}</DataTable>}
    </Panel>
    <Panel title="Importe de rifa por familia">
      <form className="toolbar mb-0" onSubmit={async (event) => {
        event.preventDefault();
        if (pending) return;
        const value = Number(new FormData(event.currentTarget).get('amount'));
        setPending(true);
        setRaffleResult(await setRaffleAmount(year.year, Math.round(value * 100)));
        setPending(false);
      }}>
        <Field label="Importe por familia (S/)"><input name="amount" required type="number" min="0.01" step="0.01" defaultValue={(year.raffleAmount / 100).toFixed(2)} /></Field>
        <button className="primary" type="submit" disabled={pending}>Guardar importe</button>
      </form>
      {raffleResult && <div className="mt-3"><Feedback result={raffleResult} /></div>}
    </Panel>
  </>;
}

function Accounts() {
  const { account, accounts, createAccount, updateAccount, deleteAccount, revealPassword } = useSchoolStore();
  const [editingId, setEditingId] = useState<string>();
  const [shown, setShown] = useState<{ id: string; password: string }>();
  const [revealingId, setRevealingId] = useState<string>();
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [feedback, setFeedback] = useState('');
  const [pending, setPending] = useState(false);
  const editing = accounts.find(({ id }) => id === editingId);

  return <Panel title="Cuentas de acceso">
    {confirmation && <ConfirmAction action={confirmation} close={() => setConfirmation(null)} />}
    <h3 className="mb-3">{editing ? `Editar cuenta de ${editing.username}` : 'Crear cuenta'}</h3>
    <form key={editing?.id ?? 'new'} className="stack mb-4" onSubmit={async (event) => {
      event.preventDefault();
      if (pending) return;
      const form = event.currentTarget;
      const fields = new FormData(form);
      const username = String(fields.get('username'));
      const password = String(fields.get('password'));
      setPending(true);
      const response = await (editing ? updateAccount(editing.id, username, password) : createAccount(username, password, fields.get('role') as Role));
      setPending(false);
      setResult(response);
      if (response.ok) {
        setFeedback(editing ? 'Cuenta actualizada.' : 'Cuenta creada.');
        form.reset();
        setEditingId(undefined);
      }
    }}>
      <div className="form-grid">
        <Field label="Usuario"><input name="username" defaultValue={editing?.username} required minLength={3} maxLength={40} autoComplete="off" /></Field>
        <Field label={editing ? 'Nueva contraseña (opcional)' : 'Contraseña'}>
          <input name="password" type="password" required={!editing} minLength={8} maxLength={128} autoComplete="new-password" />
        </Field>
        {!editing && <Field label="Rol"><select name="role" defaultValue="moderator">
          <option value="moderator">Moderador</option><option value="admin">Administrador</option>
        </select></Field>}
      </div>
      <p className="text-sm text-muted">{editing ? 'Si dejas la contraseña en blanco, se conservará la actual.' : 'Usa letras sin tildes, números, puntos, guiones o guiones bajos en el usuario. La contraseña debe tener al menos 8 caracteres.'}</p>
      <div className="flex flex-wrap gap-2">
        <button className="primary" type="submit" disabled={pending}>{editing ? 'Guardar cambios' : <><Plus size={16} /> Crear cuenta</>}</button>
        {editing && <button className="secondary" type="button" disabled={pending} onClick={() => {
          setEditingId(undefined); setResult(null);
        }}>Cancelar edición</button>}
      </div>
    </form>
    {result && !result.ok ? <div className="mb-4"><Notice error>{result.message}</Notice></div>
      : feedback && <div className="mb-4"><Notice>{feedback}</Notice></div>}
    <DataTable headers={['Usuario', 'Rol', 'Contraseña', 'Acciones']}>
      {accounts.map((item) => <tr key={item.id}>
        <td>{item.username}{item.id === account?.id && <span className="text-muted"> (tu cuenta)</span>}</td>
        <td>{roleLabels[item.role]}</td>
        <td>
          {item.passwordAvailable ? <div className="flex flex-wrap items-center gap-2">
            {shown?.id === item.id && <code className="break-all whitespace-pre-wrap select-all">{shown.password}</code>}
            <button className="text-link" type="button" disabled={Boolean(revealingId)}
              aria-label={`${shown?.id === item.id ? 'Ocultar' : 'Mostrar'} contraseña de ${item.username}`}
              onClick={async () => {
                setResult(null);
                if (shown?.id === item.id) { setShown(undefined); return; }
                setShown(undefined);
                setRevealingId(item.id);
                const response = await revealPassword(item.id);
                setRevealingId(undefined);
                if (response.ok && response.password !== undefined) setShown({ id: item.id, password: response.password });
                else setResult(response);
              }}>{shown?.id === item.id ? 'Ocultar' : 'Mostrar'}</button>
          </div> : <span className="text-muted">Disponible al asignar una nueva</span>}
        </td>
        <td><div className="flex flex-wrap gap-2">
          <button className="secondary" type="button" disabled={pending || Boolean(revealingId)} onClick={() => {
            setEditingId(item.id); setShown(undefined); setResult(null); setFeedback('');
          }}>Editar</button>
          {item.id !== account?.id && <button className="danger" type="button" disabled={pending || Boolean(revealingId)} onClick={() => {
            setShown(undefined);
            setResult(null);
            setFeedback('');
            setConfirmation({
              title: 'Eliminar cuenta', description: `Se eliminará la cuenta ${item.username} y se cerrarán sus sesiones activas.`,
              async run() {
                const response = await deleteAccount(item.id);
                if (response.ok) setFeedback('Cuenta eliminada.');
                return response;
              },
            });
          }}>Eliminar</button>}
        </div></td>
      </tr>)}
    </DataTable>
  </Panel>;
}

const tabs = ['Años escolares', 'Grados y secciones', 'Conceptos de pago', 'Cuentas'] as const;

export function SettingsScreen({ year }: { year: SchoolYear }) {
  const { restoreMock, canImport, importSchoolData } = useSchoolStore();
  const [tab, setTab] = useState<(typeof tabs)[number]>('Años escolares');
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [feedback, setFeedback] = useState('');
  const localData = canImport ? readLocalSchoolData() : null;
  return <>
    <Page title="Configuración" description={'Año escolar ' + year.year} />
    {feedback && <div className="mb-4"><Notice>{feedback}</Notice></div>}
    {confirmation && <ConfirmAction action={confirmation} close={() => setConfirmation(null)} />}
    <nav aria-label="Apartados de configuración" className="mb-4 flex flex-wrap gap-2">
      {tabs.map((item) =>
        <button key={item} className={tab === item ? 'primary' : 'secondary'} aria-pressed={tab === item} onClick={() => setTab(item)}>{item}</button>)}
    </nav>
    {tab === 'Años escolares' && <Years />}
    {tab === 'Grados y secciones' && <Sections year={year} />}
    {tab === 'Conceptos de pago' && <Concepts year={year} />}
    {tab === 'Cuentas' && <Accounts />}
    {tab === 'Años escolares' && localData && <Panel title="Datos del navegador anterior">
      <p className="mb-3 text-muted">Importa las fichas, los pagos y la configuración guardados en este navegador antes del primer cambio de datos escolares en el servidor.</p>
      <button type="button" className="secondary" onClick={() => setConfirmation({
        title: 'Importar datos del navegador',
        description: 'Los datos guardados en este navegador reemplazarán los datos escolares iniciales del servidor.',
        async run() {
          const result = await importSchoolData(localData);
          if (result.ok) setFeedback('Datos del navegador importados.');
          return result;
        },
      })}>Importar datos del navegador</button>
    </Panel>}
    {tab === 'Años escolares' && <Panel title="Datos de demostración">
      <p className="mb-3 text-muted">Recupera los datos originales de 2025, 2026 y 2027.</p>
      <button type="button" className="secondary" onClick={() => setConfirmation({
        title: 'Restaurar datos iniciales', description: 'Se reemplazarán todas las fichas, matrículas, pagos y configuraciones escolares del servidor.',
        async run() {
          const result = await restoreMock();
          if (result.ok) setFeedback('Datos de demostración restaurados.');
          return result;
        },
      })}><RotateCcw size={16} /> Restaurar datos iniciales</button>
    </Panel>}
  </>;
}
