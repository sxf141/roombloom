"use client";
import { useState } from 'react';

export default function LayoutExample() {
  const [after, setAfter] = useState(false);
  return <figure className="rb-layout-example" aria-labelledby="layout-example-title">
    <figcaption><h2 id="layout-example-title">Same room, clearer walkway</h2><p>Illustrated layout example · not a generated result</p></figcaption>
    <div role="group" aria-label="Compare the two layouts" className="rb-layout-switch">{['Before','After'].map((word,i)=><button type="button" key={word} aria-pressed={after === Boolean(i)} onClick={()=>setAfter(Boolean(i))}>{word}</button>)}</div>
    <svg viewBox="0 0 400 185" role="img" aria-label={after ? 'After: table beside the sofa, leaving a clear path between the doors' : 'Before: table interrupts the path between the doors'}>
      <rect x="8" y="8" width="384" height="169" rx="2" fill="#f3ebdc" stroke="#383e37" strokeWidth="5"/><path d="M8 103v46m384-46v46" stroke="#f3ebdc" strokeWidth="7"/><path d="M130 8h130" stroke="#87adae" strokeWidth="5"/>
      <rect x="135" y="20" width="141" height="57" rx="7" fill="#637e6c" stroke="#253d32" strokeWidth="2"/><path d="M145 30h121v35H145z M205 30v35" fill="none" stroke="#e6eee5" strokeWidth="2"/>
      <path d={after?'M8 127H392':'M8 127H130Q148 127 148 151T179 166H226Q258 166 261 146T294 127H392'} fill="none" stroke="#876524" strokeWidth="4" strokeDasharray="8 5"/>
      <g transform={after?'translate(284 25)':'translate(155 101)'}><rect width="86" height="47" rx="13" fill="#bb855c" stroke="#654a35" strokeWidth="2"/><circle cx="60" cy="22" r="10" fill="#e6ceb2"/></g>
    </svg><p aria-live="polite">{after?'After: move the table beside the sofa. Measure the narrowest part of the open walkway.':'Before: the table sits between two doors. Try the other layout to see what changes.'}</p>
  </figure>;
}
