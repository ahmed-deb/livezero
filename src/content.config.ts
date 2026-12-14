import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * Lessons live in src/content/lessons/<module-id>/<nn-slug>.mdx
 * The entry id becomes the URL: /learn/<module-id>/<nn-slug>
 */
const lessons = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/lessons' }),
  schema: z.object({
    title: z.string(),
    module: z.string(), // must match an id in src/data/modules.ts
    order: z.number(),
    summary: z.string(),
    minutes: z.number().default(10),
    objectives: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

export const collections = { lessons };
