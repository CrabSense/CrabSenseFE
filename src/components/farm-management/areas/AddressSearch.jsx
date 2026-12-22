import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Check, ChevronDown, LoaderCircle, MapPin, Search } from "lucide-react";
import { Label } from "@/components/ui/label";
import useTranslation from "@/hooks/useTranslation";
import { addressRequest, filterAdministrativeUnits } from "@/lib/areaAddress";
import { addressKey } from "@/lib/farmMap";
import farmManagementService from "@/services/farmManagementService";

function useSuggestions(key) {
  const [response, setResponse] = useState(null);
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await farmManagementService.suggestAddresses(addressRequest(key), controller.signal);
        if (!controller.signal.aborted) setResponse({ ...data, key });
      } catch {
        if (!controller.signal.aborted) setResponse({ key, status: "unavailable" });
      }
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key]);
  return key && response?.key === key ? response : null;
}

// Administrative fields commit only a catalog code. The street field also accepts free text.
export default function AddressSearch({ field, form, options, locality, onChange }) {
  const { t, language } = useTranslation();
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(false);
  const [query, setQuery] = useState(null);
  const [index, setIndex] = useState(-1);
  const inputRef = useRef(null);
  const activeOption = useRef(null);
  const detail = field === "address";
  const id = "area-" + field;
  const label = t(detail ? "farmAreas.detailAddress" : "farmAreas." + field);
  const level = label.toLocaleLowerCase(language);
  const prompt = t(detail ? "farmAreas.detailRequired" : "farmAreas.selectLevel").replace("{level}", level);
  const selected = options?.find(item => item.code === form[field]);
  const value = detail ? form.address : query ?? selected?.name ?? "";
  const length = value.trim().length;
  const expanded = open && (!detail || (locality.length === 2 && length >= 2 && length <= 250));
  const suggestions = useSuggestions(expanded && detail ? addressKey(form) : null);
  const loading = detail && expanded && !suggestions;
  const items = detail ? suggestions?.items ?? [] : filterAdministrativeUnits(options, query ?? "");
  const message = !detail ? "noUnits" : loading ? "findingPlaces" :
    suggestions?.status === "ok" ? "noPlaces" : "suggestFailed";
  const listId = id + "-options";

  useEffect(() => {
    activeOption.current?.scrollIntoView({ block: "nearest" });
  }, [index]);

  function show(input) {
    const dialog = input.closest('[role="dialog"]')?.getBoundingClientRect();
    const viewport = window.visualViewport;
    const top = Math.max(viewport?.offsetTop ?? 0, dialog?.top ?? 0);
    const bottom = Math.min((viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight),
      (dialog?.bottom ?? window.innerHeight) - 64);
    let rect = input.getBoundingClientRect();
    if (rect.top < top || rect.bottom > bottom) {
      input.scrollIntoView({ block: "center" });
      rect = input.getBoundingClientRect();
    }
    setAbove(bottom - rect.bottom < 225 && rect.top - top > bottom - rect.bottom);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    setQuery(null);
    setIndex(-1);
  }

  function pick(item) {
    inputRef.current.setCustomValidity("");
    if (detail) onChange(field, item.address, item.placeId);
    else onChange(field, item.code);
    close();
    if (window.matchMedia("(pointer: coarse)").matches) inputRef.current.blur();
  }

  function type(event) {
    const input = event.currentTarget;
    input.setCustomValidity("");
    if (detail) onChange(field, input.value);
    else {
      setQuery(input.value);
      if (form[field]) onChange(field, "");
    }
    setIndex(-1);
    show(input);
  }

  function keyDown(event) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape" && expanded) {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      show(event.currentTarget);
      if (items.length) setIndex(event.key === "ArrowDown"
        ? (index + 1) % items.length : index <= 0 ? items.length - 1 : index - 1);
    } else if (event.key === "Enter" && expanded) {
      event.preventDefault();
      const item = items[index < 0 ? 0 : index];
      if (item) pick(item);
      else if (detail) close();
    }
  }

  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id} className="text-xs text-[#416573]">
        {label}<span className="text-[#147e75]" aria-hidden="true">*</span>
      </Label>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-[#64818b]">
          {detail ? <MapPin size={15}/> : <Search size={14}/>}
        </span>
        <input ref={inputRef} id={id} name={field} type="text" autoComplete="off" required
          role="combobox" aria-autocomplete="list" aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          aria-activedescendant={expanded && items[index] ? listId + "-" + index : undefined}
          disabled={!detail && !options.length} pattern={detail ? ".*\\S.*" : undefined}
          placeholder={detail ? t("farmAreas.addressPlaceholder") : t("farmAreas.searchLevel").replace("{level}", level)}
          value={value} title={value || undefined}
          onInvalid={event => event.currentTarget.setCustomValidity(prompt)}
          onFocus={event => { if (!detail) { event.currentTarget.select(); show(event.currentTarget); } }}
          onClick={event => show(event.currentTarget)} onBlur={close} onChange={type} onKeyDown={keyDown}
          className="h-9 w-full min-w-0 truncate rounded-lg border border-[#dcebe8] bg-white px-8 text-base text-[#244b60] shadow-xs outline-none placeholder:text-[#64818b] focus:border-[#147e75]/50 focus:ring-3 focus:ring-[#147e75]/15 disabled:cursor-not-allowed disabled:bg-[#f2f7f6] disabled:opacity-65 md:text-sm"
        />
        <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[#64818b]">
          {loading ? <LoaderCircle size={14} className="animate-spin"/> : !detail && <ChevronDown size={15}/>}
        </span>
        {expanded && (
          <div className={`absolute inset-x-0 z-20 overflow-hidden rounded-xl border border-[#d5e6e4] bg-white shadow-lg ${above ? "bottom-full mb-1" : "top-full mt-1"}`}>
            <ul id={listId} role="listbox" aria-label={label} aria-busy={loading}
              className="max-h-[min(220px,32dvh)] overflow-y-auto overscroll-contain p-1 empty:hidden">
              {items.map((item, i) => {
                const checked = !detail && item.code === form[field];
                return (
                  <li role="option" id={listId + "-" + i} key={item.placeId ?? item.code} aria-selected={checked}
                    ref={i === index ? activeOption : null}
                    onMouseDown={event => event.preventDefault()} onClick={() => pick(item)}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-[#244b60] hover:bg-[#ecf7f5] ${i === index || checked ? "bg-[#e2f4f0] text-[#106a62]" : ""}`}>
                    {detail && <MapPin className="shrink-0 text-[#147e75]" size={15}/>}
                    <span className="min-w-0 flex-1 break-words">
                      {detail ? item.address : item.name}
                      {detail && <span className="block text-xs text-[#617d8b]">{locality.join(", ")}</span>}
                    </span>
                    {checked && <Check size={14}/>}
                  </li>
                );
              })}
            </ul>
            {!items.length && <p role="status" className="px-3 py-2 text-xs text-[#526f79]">{t("farmAreas." + message)}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

AddressSearch.propTypes = {
  field: PropTypes.string.isRequired,
  form: PropTypes.object.isRequired,
  options: PropTypes.array,
  locality: PropTypes.array,
  onChange: PropTypes.func.isRequired,
};
