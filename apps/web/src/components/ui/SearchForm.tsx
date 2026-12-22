import { useEffect, useRef } from "react";
import { Input } from "@/components/ui/Input";
import styles from "./SearchForm.module.css";

interface SearchFormProps {
  label: string;
  defaultValue: string;
  placeholder?: string;
  /** Gives a long placeholder more room, and fills the page on a phone */
  wide?: boolean;
  onSearch: (value: string) => void;
}

/** A search box that searches on Enter, and clears the search when emptied. */
export function SearchForm({ label, defaultValue, placeholder = "Search", wide = false, onSearch }: SearchFormProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const lastSearch = useRef(defaultValue);

  // Back and forward only change the URL, so the box is set to the URL's search. After a search from the box itself,
  // the box already has the text, and may have more by the time the results arrive.
  useEffect(() => {
    if (!inputRef.current || lastSearch.current === defaultValue) return;
    lastSearch.current = defaultValue;
    inputRef.current.value = defaultValue;
  }, [defaultValue]);

  const search = (value: string) => {
    lastSearch.current = value;
    onSearch(value);
  };

  return (
    <form
      className={wide ? `${styles.form} ${styles.wide}` : styles.form}
      role="search"
      onSubmit={event => {
        event.preventDefault();
        search(new FormData(event.currentTarget).get("search")?.toString() ?? "");
      }}
    >
      <Input
        ref={inputRef}
        name="search"
        type="search"
        defaultValue={defaultValue}
        aria-label={label}
        placeholder={placeholder}
        className={styles.input}
        onChange={event => {
          // The clear button or deleting the text empties the box
          if (event.currentTarget.value === "" && defaultValue !== "") search("");
        }}
      />
    </form>
  );
}
