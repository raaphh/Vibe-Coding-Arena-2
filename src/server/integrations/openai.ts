import "server-only";
import OpenAI from "openai";
import { z } from "zod";

export function createOpenAIClient() {
  const apiKey = z.string().trim().min(1).parse(process.env.OPENAI_API_KEY);
  return new OpenAI({ apiKey });
}
