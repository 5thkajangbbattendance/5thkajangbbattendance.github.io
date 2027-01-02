import { useState } from 'react';
import { statusOf, SECTION_LABEL, uomOf, uomWord } from '../inventory.js';
import StatusBadge from './StatusBadge.jsx';

/** How many lines show before "Show all". */
const FIRST = 5;

/** Every Low Stock and Out of Stock item, worked out from the saved stock levels. Out of Stock first. */
export default function ReorderAlert({ items, scope }) {
  const [all, setAll] = useState(false);
  const alerts = items
    .map(it => ({ it, status: statusOf(it.stock, it.threshold) }))
    .filter(a => a.status !== 'ok')
    .sort((a, b) => (a.status === b.status ? 0 : a.status === 'out' ? -1 : 1)
      || (a.it.stock - a.it.threshold) - (b.it.stock - b.it.threshold)
      || a.it.name.localeCompare(b.it.name));

  const shown = all ? alerts : alerts.slice(0, FIRST);

  return (
    <section className={'card alert-panel' + (alerts.length ? '' : ' clear')} aria-labelledby="alert-h">
      <div className="card-h">
        <div>
          <h2 id="alert-h">Reorder Alert</h2>
          <p className="card-sub g">Out of stock first, then low stock.</p>
        </div>
        <span className="count" aria-live="polite">
          {alerts.length ? alerts.length + (alerts.length === 1 ? ' item needs' : ' items need') + ' reordering' : 'Nothing to reorder'}
        </span>
      </div>
      {alerts.length ? (
        <>
        <ul className="alert-list" id="alert-list">
          {shown.map(({ it, status }) => (
            <li key={it.id}>
              <div className="al-t">
                <b>{it.name}</b>
                <span>{SECTION_LABEL[it.section]} · {it.category}</span>
              </div>
              <div className="al-n">
                <b>{it.stock}</b> {uomWord(it.stock, uomOf(it))} in stock<span className="al-at"> · reorder at {it.threshold}</span>
              </div>
              <StatusBadge status={status} />
            </li>
          ))}
        </ul>
        {alerts.length > FIRST && (
          <button type="button" className="btn alert-all" aria-expanded={all} aria-controls="alert-list" onClick={() => setAll(v => !v)}>
            {all ? 'Show fewer' : 'Show all ' + alerts.length}
          </button>
        )}
        </>
      ) : (
        <p className="alert-ok">{items.length ? 'Every item' + (scope ? ' in ' + scope : '') + ' is above its reorder threshold.' : 'No items' + (scope ? ' in ' + scope : '') + ' yet.'}</p>
      )}
    </section>
  );
}
