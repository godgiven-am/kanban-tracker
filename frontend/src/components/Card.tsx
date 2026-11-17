import { useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { request, errorMessage } from '../shared/api/http';
import { isVerified } from '../entities/user/model';
import { useAppSelector } from '../store';
import { MSG } from '../shared/config/messages';
import { cn } from '../shared/lib/cn';
import type { Card as CardT } from '../types';
import CommentSection from '../features/comment/ui/CommentSection';
import CardModal from './CardModal';

const iconBtn = 'rounded-md px-1.5 py-0.5 text-sm text-muted-foreground transition-colors hover:bg-slate-100 hover:text-foreground';

export default function Card({ card }: { card: CardT }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: card.id });
  const canEdit = useAppSelector((s) => isVerified(s.session.user));
  const count = useAppSelector((s) => s.comments.items.filter((c) => c.cardId === card.id).length);
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);

  const remove = () => {
    if (!confirm(MSG.board.confirmDelete)) return;
    request(`/cards/${card.id}`, { method: 'DELETE' }).catch((e) => alert(errorMessage(e)));
  };

  return (
    <article
      ref={setNodeRef}
      className={cn('group relative rounded-lg border bg-white p-3 shadow-sm transition-shadow hover:shadow-md', isDragging && 'z-10 opacity-70 shadow-lg')}
      style={{ transform: CSS.Translate.toString(transform) }}
    >
      <div className="flex items-start gap-2">
        {/* Only the handle starts a drag, so scrolling and tapping still work on touch screens */}
        {canEdit && (
          <span className="handle -ml-1 mt-0.5 select-none text-slate-300 hover:text-slate-500" title={MSG.board.drag} {...listeners} {...attributes}>⠿</span>
        )}
        <h4 className="min-w-0 flex-1 break-words text-sm font-medium leading-snug">{card.title}</h4>
        {canEdit && (
          <div className="flex opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
            <button className={iconBtn} onClick={() => setEditing(true)} title={MSG.common.edit} aria-label={MSG.common.edit}>✎</button>
            <button className={cn(iconBtn, 'hover:text-destructive')} onClick={remove} title={MSG.common.delete} aria-label={MSG.common.delete}>🗑</button>
          </div>
        )}
      </div>
      {card.description && <p className="mt-1.5 whitespace-pre-wrap break-words text-xs text-muted-foreground">{card.description}</p>}

      <button className="mt-2 text-xs text-muted-foreground transition-colors hover:text-foreground" onClick={() => setOpen(!open)}>
        💬 {open ? MSG.board.hideComments : MSG.board.comments}{!open && count > 0 && ` · ${count}`}
      </button>
      {open && <div className="mt-2 border-t pt-2"><CommentSection cardId={card.id} /></div>}
      {editing && <CardModal card={card} onClose={() => setEditing(false)} />}
    </article>
  );
}
