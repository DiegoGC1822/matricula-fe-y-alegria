import { useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import { money, occupancy } from '../domain';
import { levels } from '../mock';
import { useSchoolStore } from '../store';
import type { FeeConcept, Level, Result, SchoolYear, Section } from '../types';
import { DataTable, Field, Notice, Page, Panel } from '../ui';

const blankSection: Section = { id: '', level: 'Inicial', grade: '', name: '', capacity: 0 };
const blankConcept: FeeConcept = { id: '', name: '', amount: 0, levels: [...levels] };

function Feedback({ result }: { result: Result | null }) {
  return result && <div className="mb-4"><Notice error={!result.ok}>{result.ok ? 'Cambios guardados.' : result.message}</Notice></div>;
}

function Years() {
  const { data, activeYear, addYear, selectYear } = useSchoolStore();
  const [result, setResult] = useState<Result | null>(null);
  return <Panel title="Años escolares">
    <p className="mb-4 text-muted">Las fichas y matrículas se gestionan por año. Al iniciar sesión se abre el más reciente.</p>
    <form className="toolbar" onSubmit={(event) => {
      event.preventDefault();
      const year = Number(new FormData(event.currentTarget).get('year'));
      const response = addYear(year);
      if (response.ok) selectYear(year);
      else setResult(response);
    }}>
      <Field label="Nuevo año"><input name="year" placeholder="Ej. 2028" type="number" min="2000" max="9999" required /></Field>
      <button type="submit" className="primary"><Plus size={16} /> Añadir año</button>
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
  function edit(item: Section) {
    setDraft({ ...item }); setCapacity(item.id ? String(item.capacity) : ''); setResult(null);
  }
  return <Panel title={'Grados y secciones · ' + year.year}>
    <Feedback result={result} />
    {draft ? <form className="stack mb-4" onSubmit={(event) => {
      event.preventDefault();
      const response = save(year.year, { ...draft, capacity: Number(capacity) });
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
      <div className="flex gap-2"><button className="primary" type="submit">Guardar sección</button>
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
  function edit(item: FeeConcept) {
    setDraft({ ...item }); setAmount(item.id ? (item.amount / 100).toFixed(2) : ''); setResult(null);
  }
  return <>
    <Panel title={'Conceptos de pago · ' + year.year}>
      <Feedback result={result} />
      {draft ? <form className="stack mb-4" onSubmit={(event) => {
        event.preventDefault();
        const response = saveConcept(year.year, { ...draft, amount: Math.round(Number(amount) * 100) });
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
        <div className="flex gap-2"><button className="primary" type="submit">Guardar concepto</button>
          <button className="secondary" type="button" onClick={() => setDraft(null)}>Cancelar</button></div>
      </form> : <button className="secondary mb-4" onClick={() => edit(blankConcept)}><Plus size={16} /> Añadir concepto</button>}
      {!!year.concepts.length && <DataTable headers={['Concepto por alumno', 'Niveles', 'Importe', 'Acción']}>{year.concepts.map((item) =>
        <tr key={item.id}><td>{item.name}</td><td>{item.levels.join(', ')}</td><td>{money(item.amount)}</td>
          <td><button className="text-link" onClick={() => edit(item)}>Editar</button></td></tr>)}</DataTable>}
    </Panel>
    <Panel title="Importe de rifa por familia">
      <form className="toolbar mb-0" onSubmit={(event) => {
        event.preventDefault();
        const value = Number(new FormData(event.currentTarget).get('amount'));
        setRaffleResult(setRaffleAmount(year.year, Math.round(value * 100)));
      }}>
        <Field label="Importe por familia (S/)"><input name="amount" required type="number" min="0.01" step="0.01" defaultValue={(year.raffleAmount / 100).toFixed(2)} /></Field>
        <button className="primary" type="submit">Guardar importe</button>
      </form>
      {raffleResult && <div className="mt-3"><Feedback result={raffleResult} /></div>}
    </Panel>
  </>;
}

export function SettingsScreen({ year }: { year: SchoolYear }) {
  const restore = useSchoolStore((state) => state.restoreMock);
  const [tab, setTab] = useState('Años escolares');
  const [confirm, setConfirm] = useState(false);
  const [restored, setRestored] = useState(false);
  return <>
    <Page title="Configuración" description={'Años, secciones e importes · Año escolar ' + year.year} />
    <nav aria-label="Apartados de configuración" className="mb-4 flex flex-wrap gap-2">
      {['Años escolares', 'Grados y secciones', 'Conceptos de pago'].map((item) =>
        <button key={item} className={tab === item ? 'primary' : 'secondary'} aria-pressed={tab === item} onClick={() => setTab(item)}>{item}</button>)}
    </nav>
    {tab === 'Años escolares' ? <Years /> : tab === 'Grados y secciones' ? <Sections year={year} /> : <Concepts year={year} />}
    <Panel title="Datos de demostración">
      <p className="mb-3 text-muted">Recupera los datos originales de 2025, 2026 y 2027.</p>
      {confirm ? <div className="stack">
        <Notice>Se reemplazarán todas las fichas, pagos y configuraciones que hayas cambiado en este navegador.</Notice>
        <div className="flex flex-wrap gap-2"><button className="danger" onClick={() => {
          restore(); setConfirm(false); setRestored(true); setTab('Años escolares');
        }}>Confirmar restauración</button>
          <button className="secondary" onClick={() => setConfirm(false)}>Cancelar</button></div>
      </div> : <button className="secondary" onClick={() => { setConfirm(true); setRestored(false); }}>
        <RotateCcw size={16} /> Restaurar datos iniciales</button>}
      {restored && <div className="mt-3"><Notice>Datos de demostración restaurados.</Notice></div>}
    </Panel>
  </>;
}
