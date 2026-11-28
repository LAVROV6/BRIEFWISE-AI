import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1)
});

export const registerSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(12).max(128)
});

export const briefFormSchema = z.object({
  title: z.string().trim().min(3).max(120),
  content: z.string().trim().min(30).max(20000)
});