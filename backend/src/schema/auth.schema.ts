import z, { email, string } from "zod";

export const registerSchema = z.object({
  username: string("Username is required")
    .trim()
    .min(3)
    .max(50)
    .regex(/^[a-zA-Z0-9_.-]+$/),
  email: email("Email is required").toLowerCase().max(255),
  password: string("Password is required").min(8).max(128),
  firstName: string("First name is required").trim().min(1).max(50),
  lastName: string("Last name is required").trim().min(1).max(50),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  identifier: string("Username or email is required").trim(),
  password: z.string("Password is required").min(1).max(128),
});
