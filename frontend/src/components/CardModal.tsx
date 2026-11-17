import { FormEvent, useEffect, useState } from 'react';
import { request, errorMessage } from '../shared/api/http';
import { MSG } from '../shared/config/messages';
import { Button } from '../shared/ui/button';
import { Input } from '../shared/ui/input';
import { Label } from '../shared/ui/label';
import { Textarea } from '../shared/ui/textarea';
import type { Card } from '../types';

interface Props { card?: Card; columnId?: string; onClose: () => void }

export default function CardModal({ card, columnId, onClose }: Props) {
  const [title, setTitle] = useState(card?.title ?? '');
  const [description, setDescription] = useState(card?.description ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) return setError(MSG.board.titleError);
    const body = { title: title.trim(), description };
    setBusy(true);
    try {
      await (card
        ? request(`/cards/${card.id}`, { method: 'PUT', body })
        : request('/cards', { body: { ...body, columnId } }));
      onClose();
    } catch (err) { setError(errorMessage(err)); setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="grid w-full max-w-md gap-4 rounded-xl border bg-white p-5 shadow-xl">
        <h2 className="text-lg font-semibold">{card ? MSG.board.editCard : MSG.board.newCard}</h2>
        <div className="grid gap-1.5">
          <Label htmlFor="card-title">{MSG.board.cardTitle}</Label>
          <Input id="card-title" value={title} onChange={(e) => { setTitle(e.target.value); setError(''); }} placeholder={MSG.board.titlePlaceholder} autoFocus />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="card-desc">{MSG.board.cardDescription}</Label>
          <Textarea id="card-desc" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={MSG.board.descriptionPlaceholder} />
        </div>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>{MSG.common.cancel}</Button>
          <Button type="submit" disabled={busy}>{MSG.common.save}</Button>
        </div>
      </form>
    </div>
  );
}
