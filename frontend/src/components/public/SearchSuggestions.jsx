import { useTranslation } from 'react-i18next';

export function SearchSuggestions({
  id,
  suggestions,
  activeIndex = -1,
  onSelect,
  onActiveChange,
  emptyText,
}) {
  const { t } = useTranslation();
  if (!suggestions.length) {
    return (
      <ul
        id={id}
        role="listbox"
        aria-label={t('search.suggestions')}
        className="absolute z-20 mt-1 w-full rounded-md border border-slate-200 bg-white py-1 text-sm shadow-lg"
      >
        <li role="presentation" className="px-3 py-2 text-slate-500">
          {emptyText || t('search.suggestionEmpty')}
        </li>
      </ul>
    );
  }

  return (
    <ul
      id={id}
      role="listbox"
      aria-label={t('search.suggestions')}
      className="absolute z-20 mt-1 w-full rounded-md border border-slate-200 bg-white py-1 text-sm shadow-lg"
    >
      {suggestions.map((suggestion, index) => (
        <li
          key={`${suggestion}-${index}`}
          id={`${id}-option-${index}`}
          role="option"
          aria-selected={index === activeIndex}
          onMouseDown={(event) => event.preventDefault()}
          onMouseEnter={() => onActiveChange?.(index)}
          onClick={() => onSelect(suggestion)}
          className={`cursor-pointer px-3 py-2 ${
            index === activeIndex ? 'bg-blue-50 text-blue-900' : 'text-slate-800 hover:bg-slate-50'
          }`}
        >
          {suggestion}
        </li>
      ))}
    </ul>
  );
}
