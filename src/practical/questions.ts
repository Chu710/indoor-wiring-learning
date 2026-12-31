import { b11Question1 } from './q1/question';
import { b11Question2 } from './q2';
import { b11Question3 } from './q3/question';
import { b11Question4 } from './q4/question';
import { b11Question5 } from './q5/question';
import { b11Question6 } from './q6/question';
import { b11Question7 } from './q7/question';
import type { PracticalQuestion } from './types';

export const practicalQuestions: PracticalQuestion[] = [b11Question1, b11Question2, b11Question3, b11Question4, b11Question5, b11Question6, b11Question7];

export function getPracticalQuestion(id: string): PracticalQuestion | null {
  return practicalQuestions.find((question) => question.id === id) ?? null;
}
