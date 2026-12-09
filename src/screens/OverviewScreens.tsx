import { useState } from 'react';
import { BookOpen, ClipboardList, Download, GraduationCap, Ticket, Wallet } from 'lucide-react';
import { dateLabel, familyMembers, matchesFamily, money, normalize, occupancy, remaining } from '../domain';
import { downloadReport, enrollmentReport, type ReportMode } from '../export';
import { levels } from '../mock';
import { href } from '../navigation';
import { useSchoolStore } from '../store';
import type { SchoolData, SchoolYear } from '../types';
import { Badge, DataTable, Field, Notice, Page, Panel } from '../ui';

export function HomeScreen({ year }: { year: SchoolYear }) {
  const students = familyMembers(year);
  const openBalances = students.filter(({ student }) => student.enrollment && remaining(student.enrollment) > 0);
  const recent = [...year.families].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4);
  const metrics = [
    { title: 'Alumnos matriculados', value: students.filter(({ student }) => student.enrollment).length, icon: GraduationCap, href: href('alumnos') },
    { title: 'Vacantes disponibles', value: year.sections.reduce((total, section) => total + section.capacity - occupancy(year, section.id), 0), icon: BookOpen, href: href('vacantes') },
    { title: 'Alumnos con saldo pendiente', value: openBalances.length, icon: Wallet, href: '#saldos' },
  ];
  return <>
    <Page title="Inicio" description={'Resumen del año escolar ' + year.year}
      actions={<a className="primary" href={href('registro-familiar')}><ClipboardList size={17} /> Buscar o registrar familia</a>} />
    <div className="mb-5 grid gap-3 sm:grid-cols-3">{metrics.map(({ title, value, icon: Icon, href: url }) =>
      <a className="rounded-xl border border-line bg-white p-4 hover:border-brand" key={title} href={url}
        onClick={url === '#saldos' ? (event) => { event.preventDefault(); document.getElementById('saldos')?.focus(); } : undefined}>
        <span className="flex items-center gap-2 text-sm font-semibold text-muted"><Icon size={17} className="text-brand" />{title}</span>
        <strong className="mt-2 block text-3xl">{value}</strong>
      </a>)}</div>
    <div className="grid gap-x-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
      <Panel title="Familias recientes">
        {recent.length ? <ul className="divide-y divide-line">{recent.map((family) =>
          <li key={family.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0">
            <div><a className="text-link" href={href('registro-familiar', family.id)}>{family.guardian.name}</a>
              <p className="text-sm text-muted">Padrón {family.padron} · {family.students.filter(({ enrollment }) => enrollment).length} de {family.students.length} matriculados</p></div>
            <span className="text-sm text-muted">{dateLabel(family.updatedAt)}</span>
          </li>)}</ul> : <p className="text-muted">Todavía no hay fichas familiares.</p>}
      </Panel>
      <Panel title="Accesos rápidos">
        <div className="stack">
          <a className="secondary justify-start" href={href('registro-familiar')}><ClipboardList size={17} /> Buscar o registrar familia</a>
          <a className="secondary justify-start" href={href('alumnos')}><GraduationCap size={17} /> Consultar alumno</a>
          <a className="secondary justify-start" href={href('rifa')}><Ticket size={17} /> Registrar rifa</a>
        </div>
      </Panel>
    </div>
    <div id="saldos" tabIndex={-1}><Panel title="Alumnos con saldo pendiente">
      {openBalances.length ? <DataTable headers={['Alumno', 'Apoderado', 'Saldo', 'Acción']}>{openBalances.slice(0, 5).map(({ student, family }) =>
        <tr key={student.id}><td>{student.name}</td><td>{family.guardian.name}</td>
          <td className="font-semibold">{money(student.enrollment ? remaining(student.enrollment) : 0)}</td>
          <td><a className="text-link" href={href('registro-familiar', family.id)}>Abrir ficha</a></td></tr>)}</DataTable>
        : <p className="text-muted">No hay saldos pendientes en este año escolar.</p>}
    </Panel></div>
  </>;
}

function LevelFilter({ level, onChange }: { level: string; onChange: (value: string) => void }) {
  return <Field label="Nivel"><select value={level} onChange={(event) => onChange(event.target.value)}>
    <option value="">Todos los niveles</option>{levels.map((item) => <option key={item}>{item}</option>)}
  </select></Field>;
}

function GradeFilter({ year, level, grade, onChange }: {
  year: SchoolYear; level: string; grade: string; onChange: (value: string) => void;
}) {
  const options = [...new Set(year.sections.filter((section) => !level || section.level === level).map((section) => section.grade))];
  return <Field label="Grado"><select value={grade} onChange={(event) => onChange(event.target.value)}>
    <option value="">Todos los grados</option>{options.map((item) => <option key={item}>{item}</option>)}
  </select></Field>;
}

export function StudentsScreen({ year, data }: { year: SchoolYear; data: SchoolData }) {
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState('');
  const [grade, setGrade] = useState('');
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState('');
  const entries = familyMembers(year);
  const detail = entries.find(({ student }) => student.id === selected);
  const visible = entries.filter(({ student, section }) =>
    normalize(student.name + ' ' + student.dni).includes(normalize(query)) &&
    (!level || level === section?.level) && (!grade || grade === section?.grade) &&
    (!status || Boolean(student.enrollment) === (status === 'yes')));
  const history = detail ? Object.values(data).filter((item) => item.year !== year.year).sort((a, b) => b.year - a.year)
    .flatMap((item) => familyMembers(item).filter(({ student }) => student.dni === detail.student.dni && student.enrollment)
      .map((entry) => ({ ...entry, year: item.year }))) : [];
  return <>
    <Page title="Alumnos y matrículas" description={'Consulta los alumnos y sus matrículas de ' + year.year + '.'} />
    {detail ? <Panel title={detail.student.name}>
      <div className="stack"><p>DNI {detail.student.dni} · Apoderado: {detail.family.guardian.name}</p>
        <p>{detail.section ? detail.section.level + ' · ' + detail.section.grade + ' · sección ' + detail.section.name : 'Sin matrícula este año'}</p>
        <h3>Historial escolar</h3>
        {history.length > 0 ? <DataTable headers={['Año escolar', 'Nivel', 'Grado', 'Sección']}>
          {history.map((record) => <tr key={record.year}>
            <td>{record.year}</td><td>{record.section?.level ?? '—'}</td>
            <td>{record.section?.grade ?? '—'}</td><td>{record.section?.name ?? '—'}</td>
          </tr>)}
        </DataTable>
          : <p className="text-muted">No hay matrículas en otros años disponibles.</p>}
        <div className="flex flex-wrap gap-2"><a className="primary" href={href('registro-familiar', detail.family.id)}>Continuar trámite</a>
          <button className="secondary" onClick={() => setSelected('')}>Volver a la lista</button></div>
      </div>
    </Panel> : <>
      <div className="toolbar"><Field label="DNI o nombre del alumno"><input value={query} onChange={(e) => setQuery(e.target.value)} /></Field>
        <LevelFilter level={level} onChange={(value) => { setLevel(value); setGrade(''); }} />
        <GradeFilter year={year} level={level} grade={grade} onChange={setGrade} />
        <Field label="Matrícula"><select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Todas</option><option value="yes">Matriculado</option><option value="no">Sin matrícula este año</option>
        </select></Field>
      </div>
      {visible.length ? <DataTable headers={['Alumno', 'Nivel y grado', 'Sección', 'Matrícula', 'Pagos']}>{visible.map(({ student, section }) => {
        const balance = student.enrollment ? remaining(student.enrollment) : 0;
        return <tr key={student.id}><td><button className="text-link text-left" onClick={() => setSelected(student.id)}>{student.name}</button>
          <p className="text-muted">DNI {student.dni}</p></td><td>{section ? section.level + ' · ' + section.grade : '—'}</td>
          <td>{section?.name ?? '—'}</td>
          <td><Badge tone={student.enrollment ? 'good' : 'muted'}>{student.enrollment ? 'Matriculado' : 'Sin matrícula este año'}</Badge></td>
          <td><Badge tone={!student.enrollment ? 'muted' : balance ? 'warn' : 'good'}>{!student.enrollment ? 'No aplica' : balance ? 'Saldo pendiente' : 'Pagado'}</Badge></td>
        </tr>;
      })}</DataTable> : <Notice>No hay alumnos que coincidan con los filtros.</Notice>}
    </>}
  </>;
}

export function VacanciesScreen({ year }: { year: SchoolYear }) {
  const isAdmin = useSchoolStore((state) => state.account?.role === 'admin');
  const [level, setLevel] = useState('');
  const [grade, setGrade] = useState('');
  const sections = year.sections.filter((item) => (!level || item.level === level) && (!grade || item.grade === grade));
  return <>
    <Page title="Vacantes" description={'Ocupación por sección en ' + year.year + '.'}
      actions={isAdmin && <a className="secondary" href={href('configuracion')}>Configurar capacidades</a>} />
    <div className="toolbar"><LevelFilter level={level} onChange={(value) => { setLevel(value); setGrade(''); }} />
      <GradeFilter year={year} level={level} grade={grade} onChange={setGrade} /></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {sections.map((section) => {
        const occupied = occupancy(year, section.id);
        const available = section.capacity - occupied;
        return <article key={section.id} className="rounded-xl border border-line bg-white p-4">
          <div className="mb-3 flex items-center justify-between gap-2"><span className="text-sm font-medium text-muted">{section.level}</span>
            <Badge tone={available ? 'good' : 'warn'}>{available ? 'Disponible' : 'Sin vacantes'}</Badge></div>
          <h2>{section.grade} · Sección {section.name}</h2>
          <progress className="my-3 h-2 w-full accent-brand" aria-label="Ocupación de la sección" max={section.capacity || 1} value={occupied} />
          <p className="flex flex-wrap justify-between gap-2 text-sm text-muted">{occupied} de {section.capacity} matriculados
            <strong className="text-ink">{available} vacantes</strong></p>
        </article>;
      })}
    </div>
    {!sections.length && <Notice>No hay secciones para los filtros seleccionados.</Notice>}
  </>;
}

export function RaffleScreen({ year }: { year: SchoolYear }) {
  const pay = useSchoolStore((state) => state.payRaffle);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState('');
  const [message, setMessage] = useState<{ value: string; error: boolean }>();
  const family = year.families.find(({ id }) => id === selected);
  const visible = year.families.filter((item) => matchesFamily(item, query) && (!status || Boolean(item.raffle) === (status === 'paid')));
  return <>
    <Page title="Rifa familiar" description={'Año escolar ' + year.year + ' · Importe por familia ' + money(year.raffleAmount)} />
    <div className="toolbar"><Field label="Padrón, DNI o nombre del apoderado"><input value={query} onChange={(e) => setQuery(e.target.value)} /></Field>
      <Field label="Estado"><select value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="">Todas</option><option value="paid">Pagadas</option><option value="pending">Pendientes</option>
      </select></Field></div>
    {message && <div className="mb-4"><Notice error={message.error}>{message.value}</Notice></div>}
    {family && !family.raffle && <Panel title="Confirmar pago de rifa">
      <p className="mb-3">{family.guardian.name} · Padrón {family.padron} · {year.year} · {money(year.raffleAmount)}</p>
      <div className="flex flex-wrap gap-2">
        <button className="primary" onClick={async () => {
          const result = await pay(year.year, family.id, year.raffleAmount);
          setMessage(result.ok ? { value: 'Pago de rifa guardado.', error: false } : { value: result.message, error: true });
          setSelected('');
        }}>Confirmar pago</button><button className="secondary" onClick={() => setSelected('')}>Cancelar</button>
      </div>
    </Panel>}
    {visible.length ? <DataTable headers={['Apoderado', 'Padrón', 'Alumnos', 'Estado', 'Registro']}>{visible.map((item) =>
      <tr key={item.id}><td>{item.guardian.name}</td><td>{item.padron}</td><td>{item.students.length}</td>
        <td><Badge tone={item.raffle ? 'good' : 'warn'}>{item.raffle ? 'Pagado' : 'Pendiente'}</Badge></td>
        <td>{item.raffle ? dateLabel(item.raffle.date) + ' · ' + money(item.raffle.amount)
          : <button className="secondary" onClick={() => { setSelected(item.id); setMessage(undefined); }}>Registrar pago</button>}</td>
      </tr>)}</DataTable> : <Notice>No hay familias que coincidan con la búsqueda.</Notice>}
  </>;
}

export function ReportsScreen({ year }: { year: SchoolYear }) {
  const [mode, setMode] = useState<ReportMode>('students');
  const [level, setLevel] = useState('');
  const [grade, setGrade] = useState('');
  const [sectionId, setSectionId] = useState('');
  const options = year.sections.filter((section) => (!level || section.level === level) && (!grade || section.grade === grade));
  const report = enrollmentReport(year, sectionId ? options.filter(({ id }) => id === sectionId) : options, mode);
  const { headers, rows, familyCount } = report;
  const studentCount = `${rows.length} ${rows.length === 1 ? 'matrícula' : 'matrículas'}`;
  const summary = mode === 'families' ? `${familyCount} ${familyCount === 1 ? 'familia' : 'familias'}, ${studentCount}` : studentCount;
  return <>
    <Page title="Reportes" description={'Lista de matrículas del año ' + year.year + '.'}
      actions={<button className="primary" disabled={!rows.length} onClick={() => downloadReport(report)}>
        <Download size={16} /> Descargar Excel</button>} />
    <div className="toolbar">
      <Field label="Tipo de reporte"><select value={mode} onChange={(e) => setMode(e.target.value as ReportMode)}>
        <option value="students">Por alumnos</option><option value="families">Por familias</option>
      </select></Field>
      <LevelFilter level={level} onChange={(value) => { setLevel(value); setGrade(''); setSectionId(''); }} />
      <GradeFilter year={year} level={level} grade={grade} onChange={(value) => { setGrade(value); setSectionId(''); }} />
      <Field label="Sección"><select value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
        <option value="">Todas las secciones</option>{options.map((item) => <option key={item.id} value={item.id}>{item.level} · {item.grade} · {item.name}</option>)}
      </select></Field>
    </div>
    <Panel title={'Vista previa · ' + summary}>
      {rows.length ? <DataTable headers={headers}>
        {rows.map(({ id, values }) => <tr key={id}>{values.map((value, index) => <td key={headers[index]}>{value}</td>)}</tr>)}
      </DataTable> : <p className="text-muted">No hay matrículas para los filtros seleccionados.</p>}
    </Panel>
  </>;
}
