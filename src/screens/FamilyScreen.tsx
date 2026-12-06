import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import {
  dateLabel,
  matchesFamily,
  money,
  occupancy,
  personalData,
  remaining,
} from "../domain";
import { href, navigate } from "../navigation";
import { useSchoolStore } from "../store";
import type {
  Family,
  FamilyFormData,
  FamilyStudent,
  Result,
  SchoolYear,
} from "../types";
import { Badge, DataTable, Field, Notice, Page, Panel } from "../ui";

const blankStudent = () => ({ id: crypto.randomUUID(), name: "", dni: "" });
const blankFamily = (): FamilyFormData => ({
  padron: "",
  guardian: { name: "", dni: "", phone: "", address: "" },
  students: [blankStudent()],
});
const guardianFields = [
  ["name", "Nombres y apellidos"],
  ["dni", "DNI del apoderado"],
  ["phone", "Teléfono"],
  ["address", "Domicilio"],
] as const;

function FamilyForm({
  year,
  initial,
  familyId,
  cancel,
}: {
  year: number;
  initial: FamilyFormData;
  familyId?: string;
  cancel: () => void;
}) {
  const saveFamily = useSchoolStore((state) => state.saveFamily);
  const [draft, setDraft] = useState(initial);
  const [result, setResult] = useState<Result | null>(null);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const response = saveFamily(year, draft, familyId);
    setResult(response);
    if (response.ok) {
      if (familyId) cancel();
      else navigate("registro-familiar", response.id);
    }
  }
  return (
    <Panel
      title={familyId ? "Editar ficha familiar" : "Ficha familiar · " + year}
    >
      <form className="stack" onSubmit={submit}>
        <Field label={"Padrón APAFA · " + year}>
          <input
            required
            value={draft.padron}
            onChange={(e) => setDraft({ ...draft, padron: e.target.value })}
          />
        </Field>
        <h3>Apoderado</h3>
        <div className="form-grid">
          {guardianFields.map(([key, label]) => (
            <Field key={key} label={label}>
              <input
                required={key === "name" || key === "dni"}
                inputMode={
                  key === "dni" || key === "phone" ? "numeric" : undefined
                }
                maxLength={key === "dni" ? 8 : key === "phone" ? 9 : undefined}
                pattern={key === "phone" ? "\\d{1,9}" : undefined}
                value={draft.guardian[key]}
                onChange={(e) => {
                  const value =
                    key === "phone"
                      ? e.target.value.replace(/\D/g, "").slice(0, 9)
                      : e.target.value;
                  setDraft({
                    ...draft,
                    guardian: { ...draft.guardian, [key]: value },
                  });
                }}
              />
            </Field>
          ))}
        </div>
        <h3>Alumnos vinculados al apoderado</h3>
        {draft.students.map((student, index) => (
          <div key={student.id} className="form-grid items-end">
            <Field label={"Nombre del alumno " + (index + 1)}>
              <input
                required
                value={student.name}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    students: draft.students.map((item) =>
                      item.id === student.id
                        ? { ...item, name: e.target.value }
                        : item,
                    ),
                  })
                }
              />
            </Field>
            <Field label={"DNI del alumno " + (index + 1)}>
              <input
                required
                inputMode="numeric"
                maxLength={8}
                value={student.dni}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    students: draft.students.map((item) =>
                      item.id === student.id
                        ? { ...item, dni: e.target.value }
                        : item,
                    ),
                  })
                }
              />
            </Field>
            <button
              className="secondary"
              type="button"
              onClick={() =>
                setDraft({
                  ...draft,
                  students: draft.students.filter(
                    (item) => item.id !== student.id,
                  ),
                })
              }
            >
              Quitar alumno {index + 1}
            </button>
          </div>
        ))}
        <button
          type="button"
          className="secondary justify-self-start"
          onClick={() =>
            setDraft({
              ...draft,
              students: [...draft.students, blankStudent()],
            })
          }
        >
          <Plus size={16} /> Agregar alumno
        </button>
        {result && !result.ok && (
          <div className="stack">
            <Notice error>{result.message}</Notice>
            {result.familyId && (
              <a
                className="text-link"
                href={href("registro-familiar", result.familyId)}
              >
                Revisar ficha registrada
              </a>
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button className="primary" type="submit">
            Guardar ficha y vínculos
          </button>
          <button className="secondary" type="button" onClick={cancel}>
            Volver
          </button>
        </div>
      </form>
    </Panel>
  );
}

function RecoverFamily({
  year,
  onPick,
  cancel,
}: {
  year: number;
  onPick: (draft: FamilyFormData) => void;
  cancel: () => void;
}) {
  const data = useSchoolStore((state) => state.data);
  const [query, setQuery] = useState("");
  const past = Object.values(data)
    .filter((item) => item.year < year)
    .sort((a, b) => b.year - a.year);
  const defaultYear =
    past.find((item) => item.year === year - 1)?.year ?? past[0]?.year ?? "";
  const [selectedYear, setSelectedYear] = useState<number | "todos">(
    defaultYear,
  );

  const targetYears =
    selectedYear === "todos"
      ? past.map((item) => item.year)
      : typeof selectedYear === "number"
        ? [selectedYear]
        : [];

  const matches = past
    .filter((item) => targetYears.includes(item.year))
    .flatMap((item) =>
      item.families
        .filter((family) => matchesFamily(family, query, true))
        .map((family) => ({ year: item.year, family })),
    );

  return (
    <Panel title="Recuperar familia">
      <p className="mb-4 text-muted">
        Busca al apoderado que realizó el trámite. Los datos se usarán para
        crear una ficha en {year}.
      </p>
      <div className="toolbar mb-4">
        <Field label="Buscar por DNI o apoderado">
          <input
            value={query}
            placeholder="Escribe para filtrar familias..."
            onChange={(e) => setQuery(e.target.value)}
          />
        </Field>
        {past.length > 0 && (
          <Field label="Año escolar de origen">
            <select
              value={selectedYear}
              onChange={(e) =>
                setSelectedYear(
                  e.target.value === "todos" ? "todos" : Number(e.target.value),
                )
              }
            >
              {past.map((item) => (
                <option key={item.year} value={item.year}>
                  {item.year}
                </option>
              ))}
              {past.length > 1 && (
                <option value="todos">Todos los años anteriores</option>
              )}
            </select>
          </Field>
        )}
        {query.trim() && (
          <button
            type="button"
            className="secondary self-end"
            onClick={() => setQuery("")}
          >
            Limpiar búsqueda
          </button>
        )}
      </div>
      <div className="mb-4">
        <button type="button" className="secondary" onClick={cancel}>
          Volver al listado
        </button>
      </div>
      {!past.length ? (
        <Notice>
          Este año no tiene años escolares anteriores disponibles.
        </Notice>
      ) : matches.length > 0 ? (
        <DataTable
          headers={[
            "Año",
            "Apoderado",
            "Padrón histórico",
            "Alumnos",
            "Acción",
          ]}
        >
          {matches.map(({ year: source, family }) => (
            <tr key={family.id}>
              <td>{source}</td>
              <td>{family.guardian.name}</td>
              <td>{family.padron}</td>
              <td>
                {family.students.map((student) => student.name).join(", ")}
              </td>
              <td>
                <button
                  className="text-link"
                  onClick={() => onPick(personalData(family))}
                >
                  Usar datos
                </button>
              </td>
            </tr>
          ))}
        </DataTable>
      ) : query.trim() ? (
        <Notice>No hay familias que coincidan con la búsqueda.</Notice>
      ) : (
        <Notice>
          No hay familias registradas en el año escolar seleccionado.
        </Notice>
      )}
    </Panel>
  );
}

function StudentCard({
  student,
  year,
  family,
  onPay,
}: {
  student: FamilyStudent;
  year: SchoolYear;
  family: Family;
  onPay: (ids: string[]) => void;
}) {
  const enroll = useSchoolStore((state) => state.enroll);
  const pay = useSchoolStore((state) => state.pay);
  const [result, setResult] = useState<Result | null>(null);
  const [concept, setConcept] = useState("");
  const enrollment = student.enrollment;
  const section = year.sections.find(({ id }) => id === enrollment?.sectionId);
  const charges =
    enrollment?.charges.filter(
      (charge) => remaining(enrollment, charge.conceptId) > 0,
    ) ?? [];
  const pendingTotal = enrollment ? remaining(enrollment) : 0;
  const selectedCharge = charges.find((charge) => charge.conceptId === concept);
  const selectedAmount =
    concept === "all"
      ? pendingTotal
      : selectedCharge && enrollment
        ? remaining(enrollment, selectedCharge.conceptId)
        : 0;
  return (
    <article className="mb-3 rounded-lg border border-line p-4 last:mb-0">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3>{student.name}</h3>
          <p className="text-sm text-muted">DNI {student.dni}</p>
        </div>
        <Badge tone={enrollment ? "good" : "muted"}>
          {enrollment ? "Matriculado" : "Sin matrícula este año"}
        </Badge>
      </div>
      {section && enrollment && (
        <div className="stack">
          <p>
            {section.level} · {section.grade} · sección {section.name}{" "}
            <span className="text-sm text-muted">({enrollment.kind})</span>
          </p>
          {enrollment.charges.length > 0 && (
            <>
              <p className="text-sm font-semibold">
                {charges.length > 0
                  ? `Pendiente por pagar: ${money(pendingTotal)} (${charges.length} ${charges.length === 1 ? "concepto" : "conceptos"})`
                  : "Todos los conceptos están pagados."}
              </p>
              <DataTable headers={["Pagos a realizar", "Importe", "Estado"]}>
                {enrollment.charges.map((charge) => {
                  const paid = remaining(enrollment, charge.conceptId) <= 0;
                  return (
                    <tr key={charge.conceptId}>
                      <td>{charge.name}</td>
                      <td>{money(charge.amount)}</td>
                      <td>
                        <Badge tone={paid ? "good" : "warn"}>
                          {paid ? "Pagado" : "No pagado"}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </DataTable>
            </>
          )}
          {!!charges.length && (
            <form
              className="toolbar mt-2 mb-0"
              onSubmit={(event) => {
                event.preventDefault();
                const response = pay(year.year, family.id, student.id, concept);
                setResult(response);
                if (response.ok) {
                  const paidIds =
                    response.ids ?? (response.id ? [response.id] : []);
                  if (paidIds.length) onPay(paidIds);
                  setConcept("");
                }
              }}
            >
              <Field label="Concepto a pagar">
                <select
                  required
                  value={concept}
                  onChange={(e) => setConcept(e.target.value)}
                >
                  <option value="">Seleccionar concepto</option>
                  {charges.length > 1 && (
                    <option value="all">
                      Todos los conceptos pendientes ({money(pendingTotal)})
                    </option>
                  )}
                  {charges.map((charge) => (
                    <option key={charge.conceptId} value={charge.conceptId}>
                      {charge.name} (
                      {money(remaining(enrollment, charge.conceptId))})
                    </option>
                  ))}
                </select>
              </Field>
              <button className="primary" type="submit" disabled={!concept}>
                {selectedAmount > 0
                  ? `Registrar pago (${money(selectedAmount)})`
                  : "Registrar pago"}
              </button>
            </form>
          )}
        </div>
      )}
      {!enrollment && (
        <form
          className="toolbar mb-0"
          onSubmit={(event) => {
            event.preventDefault();
            const id = String(new FormData(event.currentTarget).get("section"));
            setResult(enroll(year.year, family.id, student.id, id));
          }}
        >
          <Field label="Sección y vacantes">
            <select name="section" required defaultValue="">
              <option value="">Seleccionar sección</option>
              {year.sections.map((item) => {
                const available = item.capacity - occupancy(year, item.id);
                return (
                  <option
                    key={item.id}
                    value={item.id}
                    disabled={available <= 0}
                  >
                    {item.level} · {item.grade} · {item.name} ({available}{" "}
                    vacantes)
                  </option>
                );
              })}
            </select>
          </Field>
          <button className="primary" type="submit">
            Confirmar matrícula {year.year}
          </button>
        </form>
      )}
      {result && (
        <div className="mt-3">
          <Notice error={!result.ok}>
            {result.ok ? "Registro guardado." : result.message}
          </Notice>
        </div>
      )}
    </article>
  );
}

function FamilyDetail({ year, family }: { year: SchoolYear; family: Family }) {
  const payRaffle = useSchoolStore((state) => state.payRaffle);
  const [editing, setEditing] = useState(false);
  const [visitPayments, setVisitPayments] = useState<string[]>([]);
  const [rafflePaidInVisit, setRafflePaidInVisit] = useState(false);
  const [raffleResult, setRaffleResult] = useState<Result | null>(null);
  if (editing)
    return (
      <>
        <Page
          title="Matricula familiar"
          description={"Año escolar " + year.year}
        />
        <FamilyForm
          year={year.year}
          initial={{ ...personalData(family), padron: family.padron }}
          familyId={family.id}
          cancel={() => setEditing(false)}
        />
      </>
    );
  const receipts = [
    ...family.students.flatMap(
      (student) =>
        student.enrollment?.payments
          .filter(({ id }) => visitPayments.includes(id))
          .map((payment) => ({
            ...payment,
            student: student.name,
            label:
              student.enrollment?.charges.find(
                (charge) => charge.conceptId === payment.conceptId,
              )?.name ?? payment.conceptId,
          })) ?? [],
    ),
    ...(rafflePaidInVisit && family.raffle
      ? [
          {
            id: "raffle-" + family.id,
            conceptId: "raffle",
            amount: family.raffle.amount,
            date: family.raffle.date,
            student: "Familiar",
            label: "Rifa familiar",
          },
        ]
      : []),
  ];
  return (
    <>
      <Page
        title="Matricula familiar"
        description={"Padrón " + family.padron + " · Año escolar " + year.year}
        actions={
          <a className="secondary" href={href("registro-familiar")}>
            Volver al listado
          </a>
        }
      />
      <Panel title="Apoderado">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-semibold">{family.guardian.name}</p>
            <p className="text-sm text-muted">
              DNI {family.guardian.dni}
              {family.guardian.phone && " · " + family.guardian.phone}
            </p>
            <p className="text-sm text-muted">{family.guardian.address}</p>
          </div>
          <button className="secondary" onClick={() => setEditing(true)}>
            Editar ficha
          </button>
        </div>
      </Panel>
      <Panel title="Alumnos, matrículas y pagos">
        {family.students.map((student) => (
          <StudentCard
            key={student.id}
            student={student}
            year={year}
            family={family}
            onPay={(ids) => setVisitPayments((current) => [...current, ...ids])}
          />
        ))}
      </Panel>
      <Panel title="Rifa familiar">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone={family.raffle ? "good" : "warn"}>
              {family.raffle ? "Pagado" : "Pendiente"}
            </Badge>
            {family.raffle ? (
              <span className="text-sm text-muted">
                {money(family.raffle.amount)} · {dateLabel(family.raffle.date)}
              </span>
            ) : (
              <span className="text-sm text-muted">
                Importe: {money(year.raffleAmount)}
              </span>
            )}
          </div>
          {!family.raffle && (
            <button
              type="button"
              className="primary"
              onClick={() => {
                const response = payRaffle(
                  year.year,
                  family.id,
                  year.raffleAmount,
                );
                setRaffleResult(response);
                if (response.ok) setRafflePaidInVisit(true);
              }}
            >
              Registrar pago rifa
            </button>
          )}
        </div>
        {raffleResult && (
          <div className="mt-3">
            <Notice error={!raffleResult.ok}>
              {raffleResult.ok
                ? "Pago de rifa guardado."
                : raffleResult.message}
            </Notice>
          </div>
        )}
      </Panel>
      {!!receipts.length && (
        <section className="panel receipt-print">
          <h2>Pagos de esta visita</h2>
          <p className="mb-3">
            {family.guardian.name} · Padrón {family.padron} · {year.year}
          </p>
          <DataTable headers={["Alumno", "Concepto", "Importe"]}>
            {receipts.map((item) => (
              <tr key={item.id}>
                <td>{item.student}</td>
                <td>{item.label}</td>
                <td>{money(item.amount)}</td>
              </tr>
            ))}
          </DataTable>
          <p className="my-3 font-semibold">
            Total recibido:{" "}
            {money(receipts.reduce((total, item) => total + item.amount, 0))}
          </p>
        </section>
      )}
    </>
  );
}

export function FamilyScreen({
  year,
  familyId,
}: {
  year: SchoolYear;
  familyId?: string;
}) {
  const [search, setSearch] = useState("");
  const [recovering, setRecovering] = useState(false);
  const [draft, setDraft] = useState<FamilyFormData | null>(null);
  const family = year.families.find(({ id }) => id === familyId);
  if (family) return <FamilyDetail key={family.id} year={year} family={family} />;
  const results = year.families.filter((item) => matchesFamily(item, search));

  return (
    <>
      <Page
        title="Matricula familiar"
        description={
          "Fichas familiares y matrículas correspondientes al año escolar " +
          year.year +
          "."
        }
        actions={<div className="flex flex-wrap gap-2"></div>}
      />
      {draft ? (
        <FamilyForm
          year={year.year}
          initial={draft}
          cancel={() => {
            setDraft(null);
            setRecovering(false);
          }}
        />
      ) : recovering ? (
        <RecoverFamily
          key={year.year}
          year={year.year}
          onPick={setDraft}
          cancel={() => setRecovering(false)}
        />
      ) : (
        <>
          <Panel title={"Familias registradas · " + year.year}>
            {familyId && (
              <Notice error>
                La ficha no está disponible en el año escolar seleccionado (
                {year.year}).
              </Notice>
            )}
            <div className="toolbar mb-4">
              <Field label="Buscar por padrón, DNI o apoderado">
                <input
                  value={search}
                  placeholder="Escribe para filtrar familias..."
                  onChange={(e) => setSearch(e.target.value)}
                />
              </Field>
              {search.trim() && (
                <button
                  type="button"
                  className="secondary self-end"
                  onClick={() => setSearch("")}
                >
                  Limpiar búsqueda
                </button>
              )}
            </div>
            <div className="mb-5 flex flex-wrap gap-2">
              <button
                className="primary"
                onClick={() => setDraft(blankFamily())}
              >
                <Plus size={16} /> Registrar nueva familia
              </button>
              <button className="secondary" onClick={() => setRecovering(true)}>
                Recuperar familia de año anterior
              </button>
            </div>
            {results.length > 0 ? (
              <DataTable
                headers={["Padrón", "Apoderado", "DNI", "Alumnos", "Acción"]}
              >
                {results.map((item) => (
                  <tr key={item.id}>
                    <td className="font-semibold">{item.padron}</td>
                    <td>{item.guardian.name}</td>
                    <td>{item.guardian.dni}</td>
                    <td>{item.students.length}</td>
                    <td>
                      <a
                        className="text-link"
                        href={href("registro-familiar", item.id)}
                      >
                        Abrir ficha
                      </a>
                    </td>
                  </tr>
                ))}
              </DataTable>
            ) : search.trim() ? (
              <Notice>
                No se encontraron familias que coincidan con la búsqueda en{" "}
                {year.year}.
              </Notice>
            ) : (
              <Notice>
                No hay familias registradas en el año escolar {year.year}.
              </Notice>
            )}
          </Panel>
        </>
      )}
    </>
  );
}
