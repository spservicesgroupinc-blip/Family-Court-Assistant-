import React, { useState } from 'react';
import { LifeBuoy, LogOut } from 'lucide-react';
import type { ViewMode } from '../types';

type Navigate = (v: ViewMode) => void;
export function Exit({ icon = false }: { icon?: boolean } = {}) {
  return (
    <button
      type="button"
      className="text-xs font-semibold underline underline-offset-4 text-[#a02d23] whitespace-nowrap min-h-11"
      onClick={() => {
        sessionStorage.removeItem('landingChat');
        location.replace('https://www.weather.gov/');
      }}
    >
      {icon && <LogOut size={18} aria-hidden="true" />}
      Quick exit
    </button>
  );
}
export function Safety({ go, expanded = false }: { go: Navigate; expanded?: boolean }) {
  return (
    <details open={expanded} className="my-5 text-sm rounded-xl border border-slate-200 bg-white p-4">
      <summary className="cursor-pointer font-semibold text-legal-900">
        <LifeBuoy className="inline mr-2" size={18} />
        Safety, court orders &amp; independent help
      </summary>
      <p className="my-3">
        If contact feels unsafe, is restricted or you’re unsure, stay private. You can stop here. In
        immediate danger in the US, call 911. Quick exit opens the weather and leaves your browser history
        intact.
      </p>
      <div className="flex flex-wrap gap-4 underline">
        <a href="https://www.in.gov/courts/selfservice/protection-orders" rel="noreferrer">
          Indiana protection orders &amp; advocates
        </a>
        <a href="https://www.in.gov/courts/selfservice/mediation" rel="noreferrer">
          Find mediation
        </a>
        <a href="https://www.indianalegalservices.org/" rel="noreferrer">
          Legal help
        </a>
        <button onClick={() => go('drafting')}>Court preparation</button>
      </div>
    </details>
  );
}
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export function Costs({ id = 'costs' }: { id?: string } = {}) {
  const [values, set] = useState(['', '', '', '', '', '']);
  const totals = [0, 3].map((i) => {
    const [rate, hours, other] = values.slice(i, i + 3).map(Number);
    return values[i] !== '' &&
      values[i + 1] !== '' &&
      [rate, hours, other].every((v) => Number.isFinite(v) && v >= 0)
      ? Math.round((rate * hours + other) * 100) / 100
      : null;
  });
  return (
    <section id={id} className="bg-white rounded-lg p-5 md:p-8 border border-slate-200 my-6">
      <h2 className="font-serif text-2xl text-legal-900 font-semibold">Families were never meant to be billable hours.</h2>
      <p className="text-sm text-slate-600 mt-3 max-w-2xl">
        When work is billed by the hour, every round of letters, calls and hearings can add to the bill. In{' '}
        <a
          className="underline"
          href="https://public.courts.in.gov/Decisions/api/Document/Opinion?Id=pggxXuhx2vgBZjbsXxuNPk8D-lSNm1cXhJyDXZr5q-qV4goyMhWNgnU2kyNW5jcJ0#page=13"
          target="_blank"
          rel="noreferrer"
        >
          one Indiana divorce
        </a>
        , the parents incurred about $44,000 and $46,000 in attorney fees. That’s one family’s experience.
        Your costs and potential savings will vary.
      </p>
      <p className="text-sm mt-3">
        Compare your own estimates. Include any legal review or mediation costs in the second scenario.
        These figures stay on this page.
      </p>
      {['Contested path', 'Negotiated path'].map((name, j) => (
        <fieldset key={name} className="mt-5">
          <legend className="text-sm font-semibold mb-2">{name}</legend>
          <div className="grid grid-cols-3 sm:grid-cols-4 items-end gap-2">
            {['Rate ($/hr)', 'Hours', 'Extras ($)'].map((label, k) => {
              const i = j * 3 + k;
              return (
                <label key={label} className="text-xs text-slate-600">
                  {label}
                  <input
                    className="w-full block rounded-md border border-slate-300 p-2 mt-1 text-base text-legal-900"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={values[i]}
                    onChange={(e) => set(values.map((v, n) => (n === i ? e.target.value : v)))}
                  />
                </label>
              );
            })}
            <output
              hidden={totals[0] !== null && totals[1] !== null}
              className="col-span-3 sm:col-span-1 sm:text-right text-sm py-2 font-medium"
            >
              {totals[j] === null ? 'Rate × hours + extras' : money.format(totals[j])}
            </output>
          </div>
        </fieldset>
      ))}
      {totals[0] !== null && totals[1] !== null && (
        <div className="mt-6 space-y-4" aria-hidden="true">
          {['Contested path', 'Negotiated path'].map((name, j) => (
            <div key={name}>
              <div className="flex items-baseline justify-between gap-4 text-sm">
                <span>{name}</span>
                <span className="text-lg font-semibold text-legal-900 tabular-nums">
                  {money.format(totals[j]!)}
                </span>
              </div>
              <div className="mt-1.5 h-4 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`cost-bar h-full rounded-full ${j ? 'bg-legal-400' : 'bg-legal-900'}`}
                  style={{ transform: `scaleX(${totals[j]! / Math.max(totals[0]!, totals[1]!, 1)})` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
      {totals[0] !== null && totals[1] !== null && (
        <p
          className="rise mt-4 bg-legal-50 text-legal-950 rounded-lg p-4"
          style={{ '--i': 8 } as React.CSSProperties}
          aria-live="polite"
        >
          {totals[0] === totals[1] ? 'Both paths cost the same' : (
            <>Negotiating would cost <strong>
              {money.format(Math.abs(totals[0] - totals[1]))} {totals[0] > totals[1] ? 'less' : 'more'}
            </strong></>
          )} under your assumptions. This estimate cannot predict what you’ll save.
        </p>
      )}
    </section>
  );
}
