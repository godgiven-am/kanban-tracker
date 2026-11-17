import { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { useAppSelector } from '../store';
import { isVerified } from '../entities/user/model';
import { MSG } from '../shared/config/messages';
import { cn } from '../shared/lib/cn';
import type { Column as Col } from '../types';
import Card from './Card';
import CardModal from './CardModal';

const DOTS = ['bg-slate-400', 'bg-amber-400', 'bg-emerald-500'];

export default function Column({ column, accent }: { column: Col; accent: number }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  const cards = useAppSelector((s) => s.cards);
  const canEdit = useAppSelector((s) => isVerified(s.session.user));
  const [creating, setCreating] = useState(false);

  // Cards render in the order given by column.cardIds
  const ordered = column.cardIds.map((id) => cards.find((c) => c.id === id)).filter((c) => !!c);

  return (
    <section
      ref={setNodeRef}
      className={cn('flex min-h-[160px] flex-col gap-2 rounded-xl border bg-slate-100/70 p-3 transition-colors', isOver && 'border-blue-300 bg-blue-50')}
    >
      <header className="flex items-center gap-2 px-1 pb-1">
        <span className={cn('h-2.5 w-2.5 rounded-full', DOTS[accent % DOTS.length])} />
        <h3 className="text-sm font-semibold">{column.title}</h3>
        <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium text-muted-foreground shadow-sm">{ordered.length}</span>
      </header>

      {ordered.map((c) => <Card key={c!.id} card={c!} />)}
      {ordered.length === 0 && (
        <p className="rounded-lg border border-dashed py-6 text-center text-xs text-muted-foreground">{MSG.board.emptyColumn}</p>
      )}

      {canEdit && (
        <button
          onClick={() => setCreating(true)}
          className="rounded-lg px-2 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-white hover:text-foreground"
        >
          + {MSG.board.addCard}
        </button>
      )}
      {creating && <CardModal columnId={column.id} onClose={() => setCreating(false)} />}
    </section>
  );
}
