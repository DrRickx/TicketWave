export const sanitizeFullName = (p: {
  firstName: string | null;
  lastName: string | null;
}) => [p.firstName, p.lastName].filter(Boolean).join(" ");
