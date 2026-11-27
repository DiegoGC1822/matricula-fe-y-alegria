import type { PropsWithChildren, ReactNode } from 'react';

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
