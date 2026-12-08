import { z } from "zod";

export const venueIdParamSchema = z.object({ id: z.uuid() });

const optionalCoordinate = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === "" || v == null ? undefined : v),
    z.coerce.number().min(min).max(max).optional(),
  );

const optionalCapacity = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.coerce.number().int().min(0).optional(),
);

export const listVenuesSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().trim().min(1).max(100).optional(),
    location: z.string().trim().min(1).max(100).optional(),
    minCapacity: optionalCapacity,
    maxCapacity: optionalCapacity,
    sortBy: z.enum(["createdAt", "updatedAt", "name"]).default("name"),
    order: z.enum(["asc", "desc"]).default("asc"),
  })
  .refine(
    ({ minCapacity, maxCapacity }) =>
      minCapacity === undefined ||
      maxCapacity === undefined ||
      minCapacity <= maxCapacity,
    {
      message: "Minimum capacity cannot exceed maximum capacity",
      path: ["maxCapacity"],
    },
  );

export type ListVenueQuery = z.infer<typeof listVenuesSchema>;

export const toPublicVenueSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  venueUrl: z.string().nullable(),
  streetAddress: z.string(),
  province: z.string().nullable(),
  city: z.string(),
  barangay: z.string(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  capacity: z.number().int().min(0),
  contactEmail: z.string().nullable(),
  contactPhone: z.string().nullable(),
  contactWebsite: z.string().nullable(),
});

export type PublicVenue = z.infer<typeof toPublicVenueSchema>;

export const createVenueSchema = z.object({
  name: z.string("Venue name is required").min(1).max(255).trim(),
  description: z.string().trim().max(1000).optional(),
  venueUrl: z.string().optional(),
  streetAddress: z.string().trim(),
  provinceCode: z.string("Province is required").min(1),
  cityCode: z.string("City is required").min(1),
  barangayCode: z.string("Barangay is required").min(1),
  postalCode: z.string().trim().optional(),
  latitude: optionalCoordinate(-90, 90),
  longitude: optionalCoordinate(-180, 180),
  capacity: z.coerce.number().int("Capacity is required").positive(),
  contactEmail: z.string().trim().optional(),
  contactPhone: z.string().trim().optional(),
  website: z.string().trim().optional(),
});

export type CreateVenueInput = z.infer<typeof createVenueSchema>;

export const updateVenueSchema = createVenueSchema.partial();
export type UpdateVenueInput = z.infer<typeof updateVenueSchema>;
