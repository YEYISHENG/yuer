import {feedback} from "../ui/feedback";
import { Collection } from "../ui/Collection";
import { Check, ChevronDown, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { AppModal } from "./AppModal";

export type OptionPickerItem<T extends string = string> = {
  value: T;
  label: string;
  description?: string;
  meta?: string;
};

export function OptionPicker<T extends string>({
  value,
  options,
  onChange,
  title,
  eyebrow,
  ariaLabel,
  placeholder = "请选择",
  searchable,
  searchPlaceholder = "搜索选项",
  compact = false,
  disabled = false
}: {
  value: T;
  options: ReadonlyArray<OptionPickerItem<T>>;
  onChange: (value: T) => void;
  title: string;
  eyebrow?: string;
  ariaLabel?: string;
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  compact?: boolean;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const current = options.find((item) => item.value === value);
  const showSearch = searchable ?? options.length > 6;

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return options;
    return options.filter((item) =>
      `${item.label} ${item.description ?? ""} ${item.meta ?? ""}`.toLowerCase().includes(keyword)
    );
  }, [options, query]);

  function openPicker() {
    if (disabled) return;
    setQuery("");
    setOpen(true);
  }

  return (
    <>
      <button
        type="button"
        className={compact ? "option-picker-trigger compact" : "option-picker-trigger"}
        aria-label={ariaLabel ?? title}
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={disabled}
        onClick={openPicker}
      >
        <span className="option-picker-value">
          <span className={current ? "" : "placeholder"}>{current?.label ?? placeholder}</span>
          {!compact && current?.meta ? <small>{current.meta}</small> : null}
        </span>
        <ChevronDown size={compact ? 14 : 16} className="option-picker-chevron" aria-hidden="true" />
      </button>

      {open ? (
        <AppModal label={title} title={title} eyebrow={eyebrow} className="option-picker-modal" onClose={() => setOpen(false)}>
          {(close) => (
            <div className="option-picker-dialog-body">
              {showSearch ? (
                <div className="option-picker-search">
                  <Search size={15} aria-hidden="true" />
                  <input
                    type="search"
                    value={query}
                    placeholder={searchPlaceholder}
                    aria-label={searchPlaceholder}
                    onChange={(event) => setQuery(event.currentTarget.value)}
                  />
                </div>
              ) : null}

              <div className="option-picker-list" role="listbox" aria-label={title}>
                {filtered.length ? (
                  <Collection items={filtered} scope={query} initial={20}>{(item) => {
                    const selected = item.value === value;
                    return (
                      <button
                        type="button"
                        key={item.value || "__empty__"}
                        role="option"
                        aria-selected={selected}
                        className={selected ? "option-picker-item selected" : "option-picker-item"}
                        onClick={() => {
                          if(!selected)feedback("selection","control"); onChange(item.value);
                          close();
                        }}
                      >
                        <span className="option-picker-item-copy">
                          <strong>{item.label}</strong>
                          {item.description ? <small>{item.description}</small> : null}
                        </span>
                        {item.meta ? <span className="option-picker-item-meta">{item.meta}</span> : null}
                        <span className="option-picker-check" aria-hidden="true">
                          {selected ? <Check size={16} /> : null}
                        </span>
                      </button>
                    );
                  }}</Collection>
                ) : (
                  <p className="option-picker-empty">没有匹配的选项。</p>
                )}
              </div>

              <footer className="modal-footer">
                <button className="ghost-button" type="button" onClick={close}>返回</button>
              </footer>
            </div>
          )}
        </AppModal>
      ) : null}
    </>
  );
}
