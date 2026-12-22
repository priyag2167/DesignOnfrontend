import { useState } from 'react';
import { useApi } from '../../hooks/useApi';
import { ErrorState, Loading } from '../common/UI';
import './enquiry-categories.css';

export interface EnquiryCategory {
  id: string;
  label: string;
  group: string;
  unit: string;
  fixedFee: boolean;
  aliases: string[];
}
export interface EnquirySelection {
  categories: string[];
  arrangement: 'Auto' | 'Separate' | 'Combined';
}
export interface SelectionSnapshot {
  revision: number;
  selection: EnquirySelection | null;
  version: number | null;
}

export function EnquiryCategories({
  value,
  onChange,
  disabled = false,
}: {
  value: EnquirySelection;
  onChange: (selection: EnquirySelection) => void;
  disabled?: boolean;
}) {
  const catalog = useApi<EnquiryCategory[]>('/enquiry-categories');
  const [search, setSearch] = useState('');
  if (catalog.isPending) return <Loading />;
  if (catalog.error) return <ErrorState error={catalog.error} retry={catalog.refetch} />;
  const groups = new Map<string, EnquiryCategory[]>();
  for (const c of catalog.data || []) groups.set(c.group, [...(groups.get(c.group) || []), c]);
  const hasSprinklers = value.categories.some((id) => id.startsWith('sprinklers-'));
  return (
    <section className="enquiry-categories" aria-label="Quotation categories">
      <div className="enquiry-category-heading">
        <div>
          <h3>What should AI count and quote?</h3>
          <p>
            Select the systems, sprinkler types and services requested in the email. You can change
            these later.
          </p>
        </div>
        <span role="status">{value.categories.length} selected</span>
      </div>
      <label className="category-search">
        Find a category
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="e.g. hydrants, side wall, meetings"
        />
      </label>
      <fieldset disabled={disabled}>
        {[...groups].map(([group, entries]) => {
          const visible = entries.filter((c) =>
            `${c.label} ${c.aliases.join(' ')}`.toLowerCase().includes(search.toLowerCase()),
          );
          if (!visible.length) return null;
          const choices = (
            <div className="enquiry-category-grid">
              {visible.map((c) => (
                <label key={c.id} className={value.categories.includes(c.id) ? 'selected' : ''}>
                  <input
                    type="checkbox"
                    checked={value.categories.includes(c.id)}
                    onChange={(e) =>
                      onChange({
                        ...value,
                        categories: e.target.checked
                          ? [...value.categories, c.id]
                          : value.categories.filter((id) => id !== c.id),
                      })
                    }
                  />
                  <span>
                    {c.label}
                    <small>
                      {c.fixedFee
                        ? 'Fixed fee · 1 design service'
                        : c.unit === 'meeting'
                          ? 'Count meetings × your rate'
                          : 'Count from email and drawings'}
                    </small>
                  </span>
                </label>
              ))}
            </div>
          );
          return group === 'Additional sprinkler legend types' && !search ? (
            <details key={group}>
              <summary>
                {group} · {entries.filter((c) => value.categories.includes(c.id)).length} selected
              </summary>
              {choices}
            </details>
          ) : (
            <div className="enquiry-category-group" key={group}>
              <h4>{group}</h4>
              {choices}
            </div>
          );
        })}
        {hasSprinklers && value.categories.includes('hydrants') && (
          <label className="system-arrangement">
            Sprinkler and hydrant arrangement
            <select
              aria-label="System arrangement"
              value={value.arrangement}
              onChange={(e) =>
                onChange({
                  ...value,
                  arrangement: e.target.value as EnquirySelection['arrangement'],
                })
              }
            >
              <option value="Auto">Find in sources — ask if unclear</option>
              <option value="Separate">Separate systems</option>
              <option value="Combined">Combined system</option>
            </select>
          </label>
        )}
      </fieldset>
      <p className="muted">
        Counts are drafts for your review. Missing drawings and unknown quantities need an answer.
        You choose unit rates, fixed fees, exclusions and GST before creating the quotation.
      </p>
    </section>
  );
}
