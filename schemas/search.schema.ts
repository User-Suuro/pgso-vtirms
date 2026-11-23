import { z } from "zod";

export const globalSearchInputSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1, { message: "Enter a search keyword." })
    .max(100, { message: "Keep search query under 100 characters." }),
});

export type GlobalSearchInput = z.infer<typeof globalSearchInputSchema>;
