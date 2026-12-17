import { ReviewRating, StickyNote, StudyStatus } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;

export function calculateSM2(
  note: StickyNote,
  rating: ReviewRating,
  now = Date.now()
): {
  repetitions: number;
  interval: number;
  easeFactor: number;
  nextReviewAt: number;
  lastReviewedAt: number;
  studyStatus: StudyStatus;
} {
  // Map rating to SM-2 quality (0-5)
  const qualityMap: Record<ReviewRating, number> = {
    again: 1,
    hard: 3,
    good: 4,
    easy: 5,
  };
  const q = qualityMap[rating];

  let repetitions = note.repetitions ?? 0;
  let interval = note.interval ?? 0;
  let easeFactor = note.easeFactor ?? 2.5;

  if (q < 3) {
    repetitions = 0;
    interval = 1;
  } else {
    if (repetitions === 0) {
      interval = 1;
    } else if (repetitions === 1) {
      interval = 6;
    } else {
      interval = Math.round(interval * easeFactor);
    }
    repetitions += 1;

    if (rating === 'hard') {
      interval = Math.max(1, Math.round(interval * 0.8));
    } else if (rating === 'easy') {
      interval = Math.round(interval * 1.3);
    }
  }

  easeFactor = easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  if (easeFactor < 1.3) {
    easeFactor = 1.3;
  }

  const nextReviewAt =
    rating === 'again'
      ? now + 10 * 60 * 1000 // 10 minutes for immediate re-study
      : now + interval * DAY_MS;

  let studyStatus: StudyStatus = 'review';
  if (rating === 'again') {
    studyStatus = 'unlearned';
  } else if (repetitions >= 2 && interval >= 6) {
    studyStatus = 'mastered';
  } else {
    studyStatus = 'review';
  }

  return {
    repetitions,
    interval,
    easeFactor: Number(easeFactor.toFixed(2)),
    nextReviewAt,
    lastReviewedAt: now,
    studyStatus,
  };
}
