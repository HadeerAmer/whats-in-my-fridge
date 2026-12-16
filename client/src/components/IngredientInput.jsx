// Ingredient text box with autocomplete suggestions from GET /api/ingredients?q=...
// - IngredientAutocomplete: a single controlled input (used in forms).
// - IngredientChips: type, press Enter or pick a suggestion -> the ingredient becomes a removable chip.
import { useEffect, useRef, useState } from 'react';
import api from '../services/api';
import { capitalize } from '../utils/useMeta';

function useSuggestions(query, exclude) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const q = query.trim();
    if (q.length < 1) { setItems([]); return undefined; }
    let cancelled = false;
    const timer = setTimeout(() => {
      api.get('/ingredients', { params: { q } })
        .then((res) => { if (!cancelled) setItems(res.data.ingredients.filter((i) => !exclude.includes(i.name))); })
        .catch(() => { if (!cancelled) setItems([]); });
    }, 180);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query, exclude.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  return items;
}

export function IngredientAutocomplete({ value, onChange, onSelect, exclude = [], placeholder = 'e.g. tomato', invalid, id, name, inputClassName = '', autoFocus, ariaLabel }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrapRef = useRef(null);
  const suggestions = useSuggestions(value, exclude);

  useEffect(() => {
    const close = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const choose = (name) => {
    onChange(name);
    setOpen(false);
    setActive(-1);
    onSelect?.(name);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, suggestions.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, -1)); }
    else if (e.key === 'Escape') setOpen(false);
    else if (e.key === 'Enter') {
      if (open && active >= 0 && suggestions[active]) { e.preventDefault(); choose(suggestions[active].name); }
      else if (onSelect) { e.preventDefault(); if (value.trim()) choose(value.trim()); }
    }
  };

  const showList = open && suggestions.length > 0;
  return (
    <div className="autocomplete" ref={wrapRef}>
      <input
        id={id}
        name={name}
        type="text"
        className={`form-control ${invalid ? 'is-invalid' : ''} ${inputClassName}`}
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        autoFocus={autoFocus}
        aria-label={ariaLabel}
        aria-autocomplete="list"
        aria-expanded={showList}
        onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(-1); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {showList && (
        <ul className="autocomplete-list" role="listbox">
          {suggestions.map((s, i) => (
            <li
              key={s.id}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'active' : ''}
              onMouseDown={(e) => { e.preventDefault(); choose(s.name); }}
            >
              <span>{capitalize(s.name)}</span>
              <small>{s.category}</small>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function IngredientChips({ items, onChange, placeholder = 'Type an ingredient and press Enter', size, invalid }) {
  const [text, setText] = useState('');

  const add = (name) => {
    const clean = name.trim().toLowerCase().replace(/\s+/g, ' ');
    if (clean && /^[a-z][a-z\s'-]{0,39}$/.test(clean) && !items.includes(clean)) onChange([...items, clean]);
    setText('');
  };
  const remove = (name) => onChange(items.filter((i) => i !== name));

  return (
    <div>
      <div className="d-flex gap-2">
        <div className="flex-grow-1 min-w-0">
          <IngredientAutocomplete
            value={text}
            onChange={setText}
            onSelect={add}
            exclude={items}
            placeholder={placeholder}
            invalid={invalid}
            ariaLabel="Add an ingredient"
            inputClassName={size === 'lg' ? 'form-control-lg' : ''}
          />
        </div>
        <button type="button" className={`btn btn-soft text-nowrap flex-shrink-0 ${size === "lg" ? "btn-lg" : ""}`} onClick={() => add(text)} disabled={!text.trim()}>
          <i className="bi bi-plus-lg" /><span className="d-none d-sm-inline ms-1">Add</span>
        </button>
      </div>
      {items.length > 0 && (
        <div className="chip-box mt-3">
          {items.map((i) => (
            <span className="chip" key={i}>
              {capitalize(i)}
              <button type="button" aria-label={`Remove ${i}`} onClick={() => remove(i)}><i className="bi bi-x-lg" /></button>
            </span>
          ))}
          {items.length > 1 && (
            <button type="button" className="btn btn-link btn-sm text-muted p-0 ms-1" onClick={() => onChange([])}>Clear all</button>
          )}
        </div>
      )}
    </div>
  );
}
