import { useEffect, useRef, useState } from 'react';
import { EMPTY_DRAFT, readDraft, draftTotal, totalHint, formatRM, newId, SECTION_LABEL } from '../inventory.js';
import ItemFields from './ItemFields.jsx';

/**
 * sectionTab: the section being viewed ('' = all).
 * section / onSectionChange: the form's Section, kept by the page so that choosing a section tab sets it
 * in the same moment (not one step later).
 */
export default function AddItemForm({ items, categories, onAdd, sectionTab, section = '', onSectionChange = () => {} }) {
  const [rest, setRest] = useState(EMPTY_DRAFT);
  const draft = { ...rest, section };
  const [tried, setTried] = useState(false);
  const [added, setAdded] = useState('');
  const [round, setRound] = useState(0);   // bumps after each add, so the Category picker starts fresh
  // The form stays folded behind one button until it is needed (it takes a lot of room, above all on a phone).
  const [open, setOpen] = useState(() => !!globalThis.INV_ADD_OPEN);
  const openBtn = useRef(null), nameWasOpened = useRef(false), card = useRef(null);
  useEffect(() => {
    if (open && nameWasOpened.current) { const n = card.current && card.current.querySelector('[data-field="name"]'); if (n) n.focus(); nameWasOpened.current = false; }
    if (!open && nameWasOpened.current === null) { openBtn.current && openBtn.current.focus(); nameWasOpened.current = false; }
  }, [open]);
  const show = () => { nameWasOpened.current = true; setOpen(true); };
  const hide = () => { nameWasOpened.current = null; setOpen(false); setTried(false); setAdded(''); };
  const { errors, item } = readDraft(draft, items, null);
  const shown = tried ? errors : {};
  const total = draftTotal(draft);

  function change(next, key) {
    if (key === 'section') onSectionChange(next.section);
    else setRest({ ...next, section: '' });
    setAdded('');
  }

  function submit(e) {
    e.preventDefault();
    setTried(true);
    if (Object.keys(errors).length) {
      const first = e.currentTarget.querySelector('[data-field="' + Object.keys(errors)[0] + '"]');
      if (first) first.focus();
      return;
    }
    onAdd({ id: newId(), ...item });
    setAdded(item.name + ' added to ' + SECTION_LABEL[item.section] + '.' + (sectionTab && sectionTab !== item.section ? ' Choose the ' + SECTION_LABEL[item.section] + ' tab to see it.' : ''));
    // the section stays for the next item: people usually add several for the same section
    setRest(EMPTY_DRAFT);
    setRound(r => r + 1);
    setTried(false);
    e.currentTarget.querySelector('[data-field="name"]').focus();
  }

  if (!open) return (
    <div className="add-bar">
      {added && <p className="added" role="status">{added}</p>}
      <button type="button" ref={openBtn} className="btn primary add-open" aria-expanded="false" aria-controls="add-card" onClick={show}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>Add an item
      </button>
    </div>
  );

  return (
    <section className="card" id="add-card" ref={card} aria-labelledby="add-h" onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); hide(); } }}>
      <div className="card-h">
        <div>
          <h2 id="add-h">Add an item</h2>
          <p className="card-sub g">Status and total value fill in by themselves.</p>
        </div>
        <button type="button" className="btn sm add-close" aria-expanded="true" aria-controls="add-card" onClick={hide}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>Close
        </button>
      </div>
      <form className="add-form" onSubmit={submit} noValidate>
        <ItemFields idPrefix="add" draft={draft} errors={shown} categories={categories} onChange={change} round={round} />
        <div className="add-foot">
          <p className={'total-preview ' + total.state} aria-live="polite">
            Total value <strong>{total.state === 'bad' ? '–' : formatRM(total.sen)}</strong>
            <span>{totalHint(total)}</span>
          </p>
          <button type="submit" className="btn primary">Add item</button>
        </div>
        {added && <p className="added">{added}</p>}
      </form>
    </section>
  );
}
