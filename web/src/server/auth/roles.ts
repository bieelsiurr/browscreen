import "server-only";
import { adminEmail } from "@/server/env";

/** El rol no se guarda: Admin sale de ADMIN_EMAIL. Así nadie puede dárselo. */
export type Role = "user" | "admin";
type Person = { email: string; emailVerified: boolean };

export const isAdmin = (person: Person) => person.emailVerified && !!adminEmail() && person.email.toLowerCase() === adminEmail();
export const roleOf = (person: Person): Role => (isAdmin(person) ? "admin" : "user");
