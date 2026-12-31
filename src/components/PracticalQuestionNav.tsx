import { useMemo } from 'react';
import { getBrowserStorage } from '../b11/session';
import { practicalQuestions } from '../practical/questions';
import { loadQuestionDraft, loadQuestionRecords } from '../practical/session';
import type { PracticalQuestionId } from '../practical/types';

import { questionNames } from '../practical/titles';

interface Props {
  value: PracticalQuestionId;
  onChange: (id: PracticalQuestionId) => void;
  activeProgress?: { wires: number; records: number };
}

export function PracticalQuestionNav({ value, onChange, activeProgress }: Props) {
  const saved = useMemo(() => {
    const storage = getBrowserStorage(() => window.localStorage);
    return practicalQuestions.map(({id}) => ({
      id, title: questionNames[id],
      wires: storage ? loadQuestionDraft(storage, id)?.wires.length ?? 0 : 0,
      records: storage ? loadQuestionRecords(storage, id).length : 0,
    }));
  }, [value]);
  return <nav className="practical-question-nav" aria-label="術科題目">
    {saved.map(item => {
      const current = item.id === value;
      const { wires, records } = current && activeProgress ? activeProgress : item;
      const status = [wires && `已接 ${wires} 條`, records && `完成 ${records} 次`].filter(Boolean).join(' · ');
      return <button key={item.id} aria-label={item.title} aria-pressed={current}
        aria-describedby={item.id + '-progress'} onClick={() => onChange(item.id)}>
        <span>{item.title}</span>
        <small id={item.id + '-progress'} className={records ? 'finished' : wires ? 'started' : ''}>
          {status || (current ? '目前練習' : '尚未接線')}
        </small>
      </button>;
    })}
  </nav>;
}
