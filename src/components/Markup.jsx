import React from 'react';

const BASE = import.meta.env.BASE_URL;
export const imgUrl = (name) => `${BASE}img/${name}`;

// Мини-язык формул: _{} ^{} \f{a}{b} \t{x} \o{x} {{img:file}}
function group(s, i) { // s[i] === '{' -> [content, nextIndex]
  let d = 0, j = i;
  for (; j < s.length; j++) {
    if (s[j] === '{') d++;
    else if (s[j] === '}') { d--; if (d === 0) break; }
  }
  return [s.slice(i + 1, j), j + 1];
}
function parse(s, key = 'k') {
  const out = []; let buf = ''; let n = 0;
  const flush = () => { if (buf) { out.push(buf); buf = ''; } };
  for (let i = 0; i < s.length;) {
    if (s.startsWith('{{img:', i)) {
      const e = s.indexOf('}}', i); flush();
      out.push(<img key={key + n++} className="finline" src={imgUrl(s.slice(i + 6, e))} alt="формула" loading="lazy" />);
      i = e + 2; continue;
    }
    const c = s[i];
    if ((c === '_' || c === '^') && s[i + 1] === '{') {
      const [g, nx] = group(s, i + 1); flush();
      const el = c === '_' ? <sub key={key + n++}>{parse(g, key + n)}</sub> : <sup key={key + n++}>{parse(g, key + n)}</sup>;
      out.push(el); i = nx; continue;
    }
    if (c === '\\' && s[i + 1] === 'f' && s[i + 2] === '{') {
      const [a, n1] = group(s, i + 2); const [b, n2] = group(s, n1); flush();
      out.push(<span key={key + n++} className="frac"><span>{parse(a, key + n)}</span><span>{parse(b, key + n)}</span></span>);
      i = n2; continue;
    }
    if (c === '\\' && (s[i + 1] === 't' || s[i + 1] === 'o') && s[i + 2] === '{') {
      const [a, nx] = group(s, i + 2); flush();
      out.push(<span key={key + n++} className={s[i + 1] === 't' ? 'tilde' : 'over'}>{parse(a, key + n)}</span>);
      i = nx; continue;
    }
    if (c === '\n') { flush(); out.push(<br key={key + n++} />); i++; continue; }
    buf += c; i++;
  }
  flush(); return out;
}
export function Markup({ text }) { return <span>{parse(text || '')}</span>; }

export function Figure({ fig }) {
  if (!fig) return null;
  if (fig.matrix) {
    return (
      <div className="fig matrixwrap"><span className="mlabel">{fig.label} =</span>
        <table className="matrix"><tbody>{fig.matrix.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j}>{String(v).replace('-', '−')}</td>)}</tr>)}</tbody></table>
      </div>);
  }
  if (fig.table) {
    return (
      <div className="fig"><table className="tt"><thead><tr>{fig.table.head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{fig.table.rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j}>{v}</td>)}</tr>)}</tbody></table></div>);
  }
  return null;
}

export function AnswerContent({ a }) {
  return a.img ? <img className="fopt" src={imgUrl(a.img)} alt="вариант ответа" /> : <Markup text={a.text} />;
}
