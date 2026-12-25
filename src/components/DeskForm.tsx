import { useId, type FormEvent, type ReactNode } from 'react';
import { Plus } from './Ink';
import { useLocale } from '../locale';
import type { Row } from '../desk';

export type Option = { id: string; name: string; group?: string };
export type Field = {
  key: string;
  name: string;
  /* An input type, 'textarea' or 'sum' for amounts and percentages typed as people write them. */
  type?: string;
  options?: Option[];
  /* Offered while typing; anything else can still be entered. */
  suggest?: string[];
  optional?: boolean;
  hint?: string;
  multiple?: boolean;
  shortest?: number;
  longest?: number;
  /* A date that may lie ahead, such as an expiry. Every other date records something that happened. */
  ahead?: boolean;
};
export type Values = Record<string, any>;
export type DeskRequest = (path?: string, method?: string, body?: unknown) => Promise<any>;
/* Runs an action, refreshes the desk and says how it went. Resolves to whether it was saved. */
export type Perform = (action: () => Promise<unknown>, success?: string) => Promise<boolean>;

export const today = () => new Date().toISOString().slice(0, 10);
export const choices = (rows: Row[], name: (row: Row) => string, group?: string): Option[] =>
  rows.map((row) => ({ id: row.id, name: name(row), group }));

function Options({ options }: { options: Option[] }) {
  const { t } = useLocale();
  const groups = [...new Set(options.map((option) => option.group))];
  const list = (group?: string) =>
    options
      .filter((option) => option.group === group)
      .map((option) => (
        <option value={option.id} key={option.id}>
          {option.name}
        </option>
      ));
  return (
    <>
      <option value="">{t('Choose…', 'Выберите…')}</option>
      {groups.map((group) =>
        group ? (
          <optgroup label={group} key={group}>
            {list(group)}
          </optgroup>
        ) : (
          list()
        ),
      )}
    </>
  );
}

export function DeskForm({
  title,
  fields,
  action,
  busy,
  onSubmit,
  initial = {},
}: {
  title: string;
  fields: Field[];
  action: string;
  busy: boolean;
  onSubmit: (values: Values) => Promise<boolean>;
  initial?: Values;
}) {
  const { t } = useLocale();
  const id = useId();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const entry = event.currentTarget;
    const sheet = entry.closest('details');
    const form = new FormData(entry);
    const values = Object.fromEntries(
      fields.map((field) => [
        field.key,
        field.multiple
          ? form.getAll(field.key)
          : field.type === 'checkbox'
            ? form.has(field.key)
            : form.get(field.key),
      ]),
    );
    // A saved form empties and folds away, so the same record is not sent twice.
    if (await onSubmit(values)) {
      entry.reset();
      sheet?.removeAttribute('open');
      sheet?.querySelector('summary')?.focus({ preventScroll: true });
    }
  };
  const control = (field: Field) => {
    const shared = { name: field.key, required: !field.optional };
    if (field.options && field.multiple)
      return (
        <span className="desk-checks">
          {field.options.map((option) => (
            <label key={option.id}>
              <input
                type="checkbox"
                name={field.key}
                value={option.id}
                defaultChecked={initial[field.key]?.includes(option.id)}
              />
              {option.name}
            </label>
          ))}
        </span>
      );
    if (field.options)
      return (
        <select {...shared} defaultValue={initial[field.key] ?? ''}>
          <Options options={field.options} />
        </select>
      );
    if (field.type === 'textarea')
      return (
        <textarea
          {...shared}
          minLength={field.shortest ?? 10}
          maxLength={field.longest ?? 2000}
          rows={3}
          defaultValue={initial[field.key] ?? ''}
        />
      );
    if (field.type === 'checkbox') return <input type="checkbox" {...shared} />;
    if (field.type === 'date')
      return (
        <input
          type="date"
          {...shared}
          max={field.ahead ? undefined : today()}
          defaultValue={initial[field.key] ?? (field.optional || field.ahead ? '' : today())}
        />
      );
    if (field.type === 'number')
      return (
        <input
          type="number"
          {...shared}
          min={field.shortest ?? 1}
          max={field.longest}
          step={1}
          defaultValue={initial[field.key] ?? ''}
        />
      );
    return (
      <>
        <input
          type={field.type === 'sum' ? 'text' : (field.type ?? 'text')}
          inputMode={field.type === 'sum' ? 'decimal' : undefined}
          autoComplete="off"
          {...shared}
          minLength={field.shortest}
          maxLength={field.type === 'url' ? 500 : (field.longest ?? 180)}
          list={field.suggest ? id + field.key : undefined}
          defaultValue={initial[field.key] ?? ''}
        />
        {field.suggest && (
          <datalist id={id + field.key}>
            {field.suggest.map((value) => (
              <option value={value} key={value} />
            ))}
          </datalist>
        )}
      </>
    );
  };
  return (
    <details className="unfold desk-form">
      <summary>
        <Plus />
        {title}
      </summary>
      {/* New starting values, such as a status that was just saved, start the form afresh. */}
      <form onSubmit={submit} key={JSON.stringify(initial)}>
        {fields.map((field) => {
          const name = field.name + (field.optional ? t(' · optional', ' · необязательно') : '');
          const wide = field.type === 'textarea' || field.multiple || undefined;
          const hint = field.hint && <small>{field.hint}</small>;
          return field.multiple ? (
            <fieldset key={field.key} data-wide={wide}>
              <legend>{name}</legend>
              {control(field)}
              {hint}
            </fieldset>
          ) : (
            <label
              key={field.key}
              data-wide={wide}
              data-check={field.type === 'checkbox' || undefined}
            >
              <span>{name}</span>
              {control(field)}
              {hint}
            </label>
          );
        })}
        <button
          className="btn"
          type="submit"
          aria-disabled={busy || undefined}
          aria-busy={busy || undefined}
        >
          {action}
        </button>
      </form>
    </details>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="desk-empty">{children}</p>;
}
