import { z } from "zod";

export const matchRequestSchema = z.object({
  offerId: z.string().trim().min(1).max(80),
  skills: z.array(z.string().trim().min(1).max(100)).max(100),
});
