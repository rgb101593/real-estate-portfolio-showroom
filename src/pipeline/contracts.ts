import { z } from "zod";

export const propertySnapshotSchema = z
  .object({
    reportingDate: z.string().date(),
    propertyId: z.string().regex(/^[a-z][a-z0-9-]{2,39}$/u),
    propertyName: z.string().trim().min(1).max(80),
    rentableUnits: z.number().int().positive().max(10_000),
    occupiedUnits: z.number().int().nonnegative().max(10_000),
    futureOccupiedUnits: z.number().int().nonnegative().max(10_000),
    grossResidentArCents: z.number().int().nonnegative().max(10_000_000_000),
    moveIns: z.number().int().nonnegative().max(10_000),
    moveOuts: z.number().int().nonnegative().max(10_000),
  })
  .strict()
  .superRefine((snapshot, context) => {
    if (snapshot.occupiedUnits > snapshot.rentableUnits) {
      context.addIssue({
        code: "custom",
        path: ["occupiedUnits"],
        message: "Occupied units cannot exceed rentable units",
      });
    }
    if (snapshot.futureOccupiedUnits > snapshot.rentableUnits) {
      context.addIssue({
        code: "custom",
        path: ["futureOccupiedUnits"],
        message: "Future occupied units cannot exceed rentable units",
      });
    }
  });

export type PropertySnapshot = z.infer<typeof propertySnapshotSchema>;
