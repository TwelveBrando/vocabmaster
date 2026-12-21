import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, FileText, Layers, RefreshCw, SquareStack } from 'lucide-react';
import type { Scope } from '../../services/grammarBatch';
import './RefreshMenu.css';

interface Props {
  light: boolean;
  disabled: boolean;
  total: 21 | 49;
  writing?: boolean;
  onSelect: (scope: Scope) => void;
}

export function RefreshMenu({ light, disabled, total, writing, onSelect }: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const fromEnd = useRef(false);
  const tone = light ? 'light' : 'dark';

  function dismiss() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }
  function focusItem(index: number) {
    const options = menu.current?.querySelectorAll('button');
    if (options?.length) options[(index + options.length) % options.length].focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    if (!open) return;
    if (disabled) { setOpen(false); return; }
    const anchor = trigger.current!;
    const panel = menu.current!;
    const close = () => setOpen(false);
    const outside = (e: Event) => {
      if (!panel.contains(e.target as Node) && !anchor.contains(e.target as Node)) close();
    };
    function place() {
      const rect = anchor.getBoundingClientRect();
      // The app scales the body with CSS zoom. DOMRect uses viewport pixels.
      const scale = panel.getBoundingClientRect().width / panel.offsetWidth || 1;
      const width = document.documentElement.clientWidth;
      const height = window.innerHeight;
      const gap = 8, edge = 12;
      const above = rect.top - gap - edge;
      const below = height - rect.bottom - gap - edge;
      const up = below < panel.scrollHeight * scale && above > below;
      panel.style.maxWidth = (width - edge * 2) / scale + 'px';
      panel.style.maxHeight = Math.max(0, up ? above : below) / scale + 'px';
      const box = panel.getBoundingClientRect();
      const left = rect.left + box.width > width - edge ? rect.right - box.width : rect.left;
      panel.style.left = Math.max(edge, Math.min(left, width - box.width - edge)) / scale + 'px';
      panel.style.top = (up ? rect.top - box.height - gap : rect.bottom + gap) / scale + 'px';
    }
    place();
    focusItem(fromEnd.current ? -1 : 0);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside);
    document.addEventListener('scroll', outside, true);
    window.addEventListener('resize', place);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('scroll', outside, true);
      window.removeEventListener('resize', place);
    };
  }, [open, disabled]);

  function choose(scope: Scope) {
    dismiss();
    if (!disabled) onSelect(scope);
  }

  return (
    <>
      <button type="button" className="tw-refresh" data-tone={tone} ref={trigger}
        aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined}
        disabled={disabled}
        onClick={() => { fromEnd.current = false; setOpen(!open); }}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            fromEnd.current = event.key === 'ArrowUp';
            setOpen(true);
          }
        }}>
        <RefreshCw size={15} /> Обновить <ChevronDown size={15} />
      </button>
      {open && !disabled && createPortal(
        <div className="tw-refresh-menu" data-tone={tone} id={id} role="menu" aria-label="Что обновить" ref={menu}
          onKeyDown={event => {
            const index = Array.from(event.currentTarget.querySelectorAll('button'))
              .findIndex(item => item === document.activeElement);
            switch (event.key) {
              case 'Tab': dismiss(); return;
              case 'Escape': dismiss(); break;
              case 'Home': focusItem(0); break;
              case 'End': focusItem(-1); break;
              case 'ArrowDown': focusItem(index + 1); break;
              case 'ArrowUp': focusItem(index - 1); break;
              default: return;
            }
            event.preventDefault();
            event.stopPropagation();
          }}>
          <button type="button" role="menuitem" tabIndex={-1} onClick={() => choose('item')}>
            <FileText size={17} />{writing ? 'Тема мини-текста' : 'Это задание'}
          </button>
          {!writing && (
            <button type="button" role="menuitem" tabIndex={-1} onClick={() => choose('block')}>
              <Layers size={17} />Текущий блок <span>{total === 49 ? 6 : 7} заданий</span>
            </button>
          )}
          <button type="button" role="menuitem" tabIndex={-1} onClick={() => choose('set')}>
            <SquareStack size={17} />Весь комплект <span>{total === 49 ? '49 заданий' : '21 задание'}</span>
          </button>
        </div>,
        document.body,
      )}
    </>
  );
}
