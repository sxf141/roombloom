"use client";

import { useState } from 'react';
import styles from './SofaClearanceComparison.module.css';

type Reading = { value?: number; source: string };
type Sofa = { id: string; label: string; overallDepth?: number; source: string };

export type WalkwayExample = {
  unit: 'cm';
  placement: string;
  span: Reading & { from: string; to: string };
  rearGap: Reading;
  obstruction: Reading;
  sofas: [Sofa, Sofa];
};

type Field = 'span' | 'rearGap' | 'obstruction' | 'depthA' | 'depthB';
type Inputs = Record<Field, string>;
type Errors = Partial<Record<Field, string>>;

function calculate(inputs: Inputs) {
  const errors: Errors = {};
  // Work in hundredths of a centimeter so decimal tape readings subtract exactly.
  function read(key: Field, allowZero = false) {
    const raw = inputs[key].trim();
    if (!raw) {
      errors[key] = allowZero
        ? 'Enter a measurement. Use 0 only if you checked that there is none.'
        : 'Enter the missing measurement in cm.';
    } else if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(raw)) {
      errors[key] = 'Enter a nonnegative number in cm, with up to two decimal places and no unit suffix.';
    } else {
      const value = Math.round(Number(raw) * 100);
      if (!Number.isSafeInteger(value) || value > 10000000) {
        errors[key] = 'Check the unit and enter a room measurement of 100,000 cm or less.';
      } else if (!allowZero && value === 0) {
        errors[key] = 'This distance must be greater than 0 cm.';
      } else {
        return value;
      }
    }
    return null;
  }

  const span = read('span');
  const rearGap = read('rearGap', true);
  const obstruction = read('obstruction', true);
  const depthA = read('depthA');
  const depthB = read('depthB');
  if (span !== null && rearGap !== null && obstruction !== null && rearGap + obstruction >= span) {
    errors.span = 'The rear gap and obstruction use up the entire span or more. Measure wall to wall, not just to the console front.';
  }
  if (span === null || rearGap === null || obstruction === null || depthA === null || depthB === null || errors.span) {
    return { errors, result: null };
  }
  const available = span - rearGap - obstruction;
  const netA = available - depthA;
  const netB = available - depthB;
  return { errors, result: { span, rearGap, obstruction, depthA, depthB, netA, netB, difference: Math.abs(netA - netB) } };
}

function cm(value: number) {
  return `${value / 100} cm`;
}

export default function SofaClearanceComparison({ example, studioHref }: { example: WalkwayExample; studioHref: string }) {
  const [a, b] = example.sofas;
  const original: Inputs = {
    span: String(example.span.value ?? ''),
    rearGap: String(example.rearGap.value ?? ''),
    obstruction: String(example.obstruction.value ?? ''),
    depthA: String(a.overallDepth ?? ''),
    depthB: String(b.overallDepth ?? ''),
  };
  const [changes, setChanges] = useState<Partial<Inputs>>({});
  const inputs = { ...original, ...changes };
  const { errors, result } = calculate(inputs);
  const fields: { key: Field; label: string; source: string; hint: string }[] = [
    { key: 'span', label: 'Wall-to-wall span', source: example.span.source, hint: `Tape measure: from the ${example.span.from} to the ${example.span.to}.` },
    { key: 'rearGap', label: 'Rear gap behind both sofas', source: example.rearGap.source, hint: 'Tape measure: sofa wall to the shared rear line, including trim or cord space.' },
    { key: 'obstruction', label: 'Obstruction at the opposite wall', source: example.obstruction.source, hint: 'Tape measure: opposite wall to the closest projecting edge, including any gap behind it.' },
    { key: 'depthA', label: `${a.label} overall depth`, source: a.source, hint: 'Use the assembled product drawing, from the back to the furthest front edge.' },
    { key: 'depthB', label: `${b.label} overall depth`, source: b.source, hint: 'Use the assembled product drawing, not the seat or shipping-box depth.' },
  ];
  const edited = Object.keys(changes).length;
  const sourceLabel = edited === 0 ? 'Illustrative example' : edited < fields.length ? 'Your entries and remaining example values' : 'Your entries';

  return <div className={styles.comparison} role="group" aria-labelledby="sofa-comparison-title">
    <h3 id="sofa-comparison-title">Compare two sofas in the same spot</h3>
    <p>{example.placement}</p>
    <p>The starting numbers are for practice, not measurements from the photo. Replace all five with your tape readings and product specifications in centimeters.</p>
    <div className={styles.actions}>
      <button type="button" onClick={() => setChanges({ span: '', rearGap: '', obstruction: '', depthA: '', depthB: '' })}>Clear for my room</button>
      <button type="button" onClick={() => setChanges({})}>Restore example</button>
    </div>
    <div className={styles.fields}>
      {fields.map(({ key, label, source, hint }) => {
        const id = `sofa-${key}`;
        const error = errors[key];
        return <div key={key} className={styles.field}>
          <label htmlFor={id}>{label} ({example.unit})</label>
          <input id={id} name={key} type="text" inputMode="decimal" autoComplete="off" required
            value={inputs[key]} aria-invalid={Boolean(error)}
            aria-describedby={`${id}-source${error ? ` ${id}-error` : ''}`}
            onChange={event => {
              const value = event.currentTarget.value;
              setChanges(previous => ({ ...previous, [key]: value }));
            }} />
          <small id={`${id}-source`}>
            {changes[key] === undefined ? source : `${inputs[key].trim() ? 'Your entry. ' : ''}${hint}`}
          </small>
          {error && <span id={`${id}-error`} className={styles.error}>{error}</span>}
        </div>;
      })}
    </div>
    <div className={styles.results} role="status" aria-atomic="true">
      {!result ? <div className={styles.error}>
        <strong>Comparison paused.</strong> {fields.filter(field => errors[field.key]).map(field => field.label).join(', ')}: check the highlighted measurements above.
      </div> : <>
        <strong>{sourceLabel} · Net walkway width</strong>
        <span>Wall span − rear gap − overall depth − obstruction</span>
        <div className={styles.pair}>
          {([
            [a.label, result.depthA, result.netA],
            [b.label, result.depthB, result.netB],
          ] as const).map(([label, depth, net]) => (
            <div className={styles.outcome} key={label}>
              <strong>{label}</strong>
              <span>{cm(result.span)} − {cm(result.rearGap)} − {cm(depth)} − {cm(result.obstruction)} = {cm(net)}</span>
              {net < 0 ? <strong className={styles.error}>Does not fit: {cm(-net)} overlap.</strong>
                : net === 0 ? <strong className={styles.error}>No walkway remains (0 cm).</strong>
                : <strong className={styles.width}>{cm(net)} remaining</strong>}
            </div>
          ))}
        </div>
        {result.netA < 0 || result.netB < 0 ? <span>Depth difference: {cm(result.difference)}. An overlap is not walking space. Change the placement or choose a shallower sofa and measure again.</span>
          : result.difference === 0 ? <span>Both leave the same gap. Difference: 0 cm.</span>
          : <strong>{result.netA > result.netB ? a.label : b.label} leaves {cm(result.difference)} more space at this point.</strong>}
        {Math.max(result.netA, result.netB) > 0 && <span>A positive gap alone does not prove you can pass. Mark the fronts on the floor and walk the route.</span>}
      </>}
    </div>
    <div className={styles.links}>
      <a href={studioHref}>Open the room-photo studio and select Try a Product</a>
      <a href="#floor-recheck">Check the result on the floor ↓</a>
    </div>
  </div>;
}
