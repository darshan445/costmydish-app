'use client';

import { useId, useState } from 'react';

/**
 * A name box that suggests saved things while typing. Arrow keys and Enter pick, Escape closes; any other name can be typed.
 * groups: [{ title, items: [{ key, label, detail, disabled }] }], already filtered · onPick(item) · onLeave(): the box lost focus · footer: shown under the suggestions.
 */
export function NameCombobox({ id, label = 'Name', value, onChange, onPick, onLeave, groups, footer = null, className, placeholder, maxLength }) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const items = groups.flatMap((group) => group.items);
  const showList = open && (items.length > 0 || Boolean(footer));

  function pick(item) {
    if (item.disabled) return;
    onPick(item);
    setOpen(false);
  }

  function handleKeyDown(event) {
    if (!showList) return;
    if (event.key === 'Escape') setOpen(false);
    if (items.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => (index + 1) % items.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => (index - 1 + items.length) % items.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      pick(items[Math.min(active, items.length - 1)]);
    }
  }

  return (
    <div className="relative w-full">
      <input
        id={id}
        aria-label={label}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        className={className}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => { setOpen(false); onLeave?.(); }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        maxLength={maxLength}
      />
      {showList ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-xl border border-border bg-surface py-1 shadow-xl"
        >
          {groups.filter((group) => group.items.length > 0).flatMap((group) => [
            <li key={group.title} className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-text-secondary" role="presentation">{group.title}</li>,
            ...group.items.map((item) => (
              <li
                key={item.key}
                role="option"
                aria-selected={items[active] === item}
                aria-disabled={item.disabled || undefined}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => pick(item)}
                onMouseEnter={() => setActive(items.indexOf(item))}
                className={`flex min-h-11 items-center justify-between gap-3 px-3 py-2 text-sm ${item.disabled ? 'opacity-60' : 'cursor-pointer'} ${items[active] === item ? 'bg-primary/10' : ''}`}
              >
                <span className="truncate font-semibold text-text">{item.label}</span>
                <span className="shrink-0 text-xs text-text-secondary">{item.detail}</span>
              </li>
            )),
          ])}
          {footer ? <li role="presentation" className="border-t border-border px-3 py-2 text-xs text-text-secondary">{footer}</li> : null}
        </ul>
      ) : null}
    </div>
  );
}
