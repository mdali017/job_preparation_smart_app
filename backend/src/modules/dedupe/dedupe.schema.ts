import { z } from 'zod';

export const eventIdSchema = z.guid('অবৈধ আইডি');

export const listDuplicatesQuerySchema = z.object({
  cursorCreatedAt: z.string().datetime({ offset: true }).optional(),
  cursorId: z.guid().optional(),
});

export const decidePairSchema = z.object({
  decision: z.enum(['same_question', 'different_question', 'related']),
});
