import { useRef, useState, ChangeEvent, KeyboardEvent } from 'react';
import { cn } from '../lib/utils/cn';

interface Field {
  name: string;
  path: string;
  type: string;
  example?: unknown;
}

interface TemplateEditorProps {
  value: string;
  onChange: (val: string) => void;
  fields: Field[];
  rows?: number;
  placeholder?: string;
  className?: string;
}

export function TemplateEditor({
  value,
  onChange,
  fields,
  rows = 4,
  placeholder,
  className,
}: TemplateEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [filter, setFilter] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  const detectTrigger = (text: string, cursor: number) => {
    const before = text.slice(0, cursor);
    const match = before.match(/\{+([a-zA-Z0-9_.]*)$/);
    return match ? { match: match[0], filter: match[1] } : null;
  };

  const handleChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const newVal = e.target.value;
    onChange(newVal);

    const cursor = e.target.selectionStart ?? newVal.length;
    const trigger = detectTrigger(newVal, cursor);

    if (trigger) {
      setFilter(trigger.filter);
      setShowDropdown(true);
      setActiveIdx(0);
    } else {
      setShowDropdown(false);
    }
  };

  const filteredFields = fields.filter(
    (f) => !filter || f.name.toLowerCase().includes(filter.toLowerCase())
  );

  const insertField = (field: Field) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const cursor = textarea.selectionStart ?? value.length;
    const before = value.slice(0, cursor);
    const after = value.slice(cursor);

    const trigger = detectTrigger(before, before.length);
    if (!trigger) return;

    const start = before.length - trigger.match.length;
    const isSectionable = field.type === 'array';

    const insertion = isSectionable
      ? `{{#${field.name}}}\n  \n{{/${field.name}}}`
      : `{{${field.name}}}`;

    const newVal = before.slice(0, start) + insertion + after;
    onChange(newVal);
    setShowDropdown(false);

    setTimeout(() => {
      textarea.focus();
      const pos = start + insertion.indexOf('\n') + 3;
      textarea.setSelectionRange(
        isSectionable ? pos : start + insertion.length,
        isSectionable ? pos : start + insertion.length
      );
    }, 0);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!showDropdown || filteredFields.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (i + 1) % filteredFields.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => (i - 1 + filteredFields.length) % filteredFields.length);
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      if (filteredFields[activeIdx]) insertField(filteredFields[activeIdx]);
    } else if (e.key === 'Escape') {
      setShowDropdown(false);
    }
  };

  return (
    <div className="relative">
      <textarea
        ref={textareaRef}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
        rows={rows}
        placeholder={placeholder}
        className={cn(
          'w-full rounded-lg border px-3 py-2 text-sm resize-none font-mono',
          'bg-slate-800 border-slate-600 text-slate-100 placeholder-slate-500',
          'focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent',
          'transition-colors',
          className
        )}
      />

      {showDropdown && filteredFields.length > 0 && (
        <div
          className="absolute z-20 w-full mt-1 max-h-44 overflow-y-auto
                     bg-slate-800 border border-slate-600 rounded-lg shadow-xl"
        >
          {filteredFields.map((f, i) => (
            <button
              key={f.path}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                insertField(f);
              }}
              className={cn(
                'w-full text-left px-3 py-2 text-sm flex items-center gap-3 transition-colors',
                i === activeIdx ? 'bg-blue-600/30 text-blue-300' : 'text-slate-200 hover:bg-slate-700'
              )}
            >
              <code className="text-blue-400 text-xs">
                {f.type === 'array' ? `{{#${f.name}}}` : `{{${f.name}}}`}
              </code>
              <span className="text-xs text-slate-400">{f.type}</span>
            </button>
          ))}
        </div>
      )}

      {fields.length > 0 && (
        <p className="text-xs text-slate-500 mt-1">
          Escribe <code className="text-amber-400">{'{'}</code> para autocompletar campos disponibles
        </p>
      )}
    </div>
  );
}
