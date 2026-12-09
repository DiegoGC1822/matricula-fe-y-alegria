import { useEffect, useId, useRef, useState, type PropsWithChildren, type ReactNode } from 'react';
import type { Result } from './types';

export function Page({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return <header className="page-heading">
    <div><h1>{title}</h1>{description && <p>{description}</p>}</div>{actions}
  </header>;
}

export function Panel({ title, children }: PropsWithChildren<{ title?: string }>) {
  return <section className="panel">{title && <h2>{title}</h2>}{children}</section>;
}

export function Notice({ children, error = false }: PropsWithChildren<{ error?: boolean }>) {
  return <p className={'notice ' + (error ? 'notice-error' : '')} role={error ? 'alert' : 'status'}>{children}</p>;
}

export function Badge({ children, tone = 'muted' }: PropsWithChildren<{ tone?: 'good' | 'warn' | 'muted' }>) {
  return <span className={'badge badge-' + tone}>{children}</span>;
}

export function Field({ label, children }: PropsWithChildren<{ label: string }>) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

export function DataTable({ headers, children }: PropsWithChildren<{ headers: string[] }>) {
  return <div className="table-wrap"><table><thead><tr>{headers.map((header) =>
    <th key={header} scope="col">{header}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}

export interface Confirmation {
  title: string;
  description: string;
  run: () => Promise<Result>;
}

export function ConfirmAction({ action, close }: { action: Confirmation; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={descriptionId}
    className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-line bg-white p-5 text-ink shadow-xl backdrop:bg-black/50"
    onCancel={(event) => { event.preventDefault(); if (!pending) close(); }}>
    <div className="stack">
      <h2 id={titleId}>{action.title}</h2>
      <p id={descriptionId} className="text-muted">{action.description}</p>
      {error && <Notice error>{error}</Notice>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="secondary" autoFocus disabled={pending} onClick={close}>Cancelar</button>
        <button type="button" className="danger" disabled={pending} onClick={async () => {
          setPending(true);
          const result = await action.run();
          if (result.ok) close();
          else { setError(result.message); setPending(false); }
        }}>Confirmar</button>
      </div>
    </div>
  </dialog>;
}
