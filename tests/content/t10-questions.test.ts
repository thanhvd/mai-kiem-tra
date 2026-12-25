import type { IssueCode, QuestionContent } from '@mkt/content';
import { describe, expect, it } from 'vitest';
import { at, editContent, issuesOf } from './support.ts';
import type { Draft } from './support.ts';

let shipped: readonly QuestionContent[] = [];
editContent(({ questions }) => {
  shipped = questions.questions;
});
const countBy = (keyOf: (question: QuestionContent) => string) =>
  shipped.reduce<Record<string, number>>((counts, question) => {
    const key = keyOf(question);
    return { ...counts, [key]: (counts[key] ?? 0) + 1 };
  }, {});

describe('T10 question bank of C3', () => {
  it('has the 24 sample questions of the plan, four of them for listening', () => {
    expect(shipped).toHaveLength(24);
    expect(countBy(({ level }) => level)).toEqual({ A1: 12, A2: 12 });
    expect(countBy(({ type }) => type)).toEqual({ picture_choice: 6, single_choice: 14, listening: 4 });
    expect(Object.values(countBy(({ objective }) => objective))).toEqual(Array.from({ length: 8 }, () => 3));
  });

  it('is all marked as a draft, since nobody has reviewed it yet', () => {
    expect(shipped.filter(({ status }) => status !== 'draft')).toEqual([]);
  });

  it('does not put the right answer in the same place every time', () => {
    expect(Object.values(countBy(({ correct }) => correct.join())).every((count) => count === 8)).toBe(true);
  });

  it('gives no hint that contains the right answer', () => {
    for (const { hintVi, choices, correct } of shipped) {
      for (const id of correct) {
        expect(hintVi.toLowerCase().split(/[^\p{L}\p{N}]+/u)).not.toContain(choices[id]?.toLowerCase());
        expect(hintVi.toLowerCase()).not.toContain(`“${String(choices[id]).toLowerCase()}”`);
      }
    }
  });
});

const questionAt = ({ questions }: Draft, index: number) => at(questions.questions, index);

describe('T10 checks of the question bank', () => {
  it.each<[string, IssueCode, string, (draft: Draft) => void]>([
    [
      'a right answer that is not offered',
      'answer_key',
      'questions[6].correct',
      (draft) => (questionAt(draft, 6).correct = ['v9']),
    ],
    [
      'only right answers',
      'answer_key',
      'questions[6].choices',
      (draft) => (questionAt(draft, 6).correct = ['v1', 'v2', 'v3']),
    ],
    [
      'two answers with the same words',
      'answer_key',
      'questions[6].choices',
      (draft) => (questionAt(draft, 6).choices['v1'] = 'thư viện'),
    ],
    [
      'two answers with the same picture',
      'answer_key',
      'questions[0].pictures',
      (draft) => {
        const question = questionAt(draft, 0);
        if (question.type === 'picture_choice') {
          question.pictures['v2'] = { object: 'pencil', place: 'under', anchor: 'desk' };
        }
      },
    ],
    [
      'an answer without a picture',
      'answer_key',
      'questions[0].pictures',
      (draft) => {
        const question = questionAt(draft, 0);
        if (question.type === 'picture_choice') {
          Reflect.deleteProperty(question.pictures, 'v2');
        }
      },
    ],
    [
      'an unknown objective',
      'unknown_reference',
      'questions[6].objective',
      (draft) => (questionAt(draft, 6).objective = 'objective.a1.nowhere'),
    ],
    ['the wrong level', 'wrong_level', 'questions[6].level', (draft) => (questionAt(draft, 6).level = 'A2')],
    [
      'another content version',
      'content_version_mismatch',
      'contentVersion',
      ({ questions }) => (questions.contentVersion = '9.9.9'),
    ],
    [
      'an unknown kind of question',
      'schema',
      'questions[6].type',
      (draft) => Reflect.set(questionAt(draft, 6), 'type', 'essay'),
    ],
    [
      'the text of what should be heard',
      'unknown_key',
      'questions[8].text',
      (draft) => Reflect.set(questionAt(draft, 8), 'text', 'The library is next to the music room.'),
    ],
  ])('refuses %s', (_name, code, path, edit) => {
    const found = issuesOf(editContent((draft) => void edit(draft)));
    expect(found.map((issue) => [issue.code, issue.file, issue.path])).toEqual([[code, 'questions/c3.json', path]]);
  });

  it('refuses a prompt that no question fits, and warns about a question that no prompt asks', () => {
    const none = issuesOf(
      editContent(({ questions }) => {
        questions.questions = questions.questions.filter(({ objective }) => objective !== 'objective.a2.past_events');
      }),
    );
    expect(none).toMatchObject([
      { severity: 'error', code: 'no_question', path: 'days[9].nodes[1].opportunity.objectives.A2' },
    ]);
    const unused = issuesOf(
      editContent((draft) => (questionAt(draft, 6).contexts = ['context.classroom'])),
    );
    expect(unused).toMatchObject([{ severity: 'warning', code: 'unused_question', path: 'questions[6]' }]);
  });
});
