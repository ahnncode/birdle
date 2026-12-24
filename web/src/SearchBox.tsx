import { KeyboardEvent, useId, useState } from "react";
import type { Bird } from "../../core/src/index";
import { searchBirds } from "../../core/src/search";

const MAX_OPTIONS = 8;

interface Props {
  birds: Bird[];
  /** Birds already guessed; they are not offered again. */
  exclude: Bird[];
  disabled: boolean;
  onGuess: (bird: Bird) => void;
}

/** A combobox: type part of a name, pick with the mouse, or with the arrow keys and Enter. */
export function SearchBox({ birds, exclude, disabled, onGuess }: Props) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const id = useId();
  const listId = `${id}-list`;

  const excluded = new Set(exclude.map((b) => b.id));
  const options = searchBirds(query, birds)
    .filter((b) => !excluded.has(b.id))
    .slice(0, MAX_OPTIONS);
  const showList = open && query.trim() !== "";
  const current = Math.min(active, Math.max(options.length - 1, 0));

  const choose = (bird: Bird) => {
    onGuess(bird);
    setQuery("");
    setActive(0);
    setOpen(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      if (options.length) setActive((current + (e.key === "ArrowDown" ? 1 : options.length - 1)) % options.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (showList && options[current]) choose(options[current]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div className="search">
      <label htmlFor={id}>Guess a bird</label>
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && options[current] ? `${id}-${options[current].id}` : undefined}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder="Type a name, such as robin"
        value={query}
        disabled={disabled}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      />
      <ul id={listId} role="listbox" aria-label="Matching birds" hidden={!showList}>
        {showList &&
          options.map((b, i) => (
            <li
              key={b.id}
              id={`${id}-${b.id}`}
              role="option"
              aria-selected={i === current}
              // mousedown, not click: the input's blur would close the list before a click lands.
              onMouseDown={(e) => {
                e.preventDefault();
                choose(b);
              }}
              onMouseEnter={() => setActive(i)}
            >
              {b.common} <i>{b.scientific}</i>
            </li>
          ))}
        {showList && options.length === 0 && (
          <li className="empty" role="option" aria-selected={false} aria-disabled={true}>
            No bird matches. Try part of a name.
          </li>
        )}
      </ul>
    </div>
  );
}
