import { z } from "zod";

export const irpBorrowedDecisionSchema = z
  .object({
    requestId: z
      .number()
      .int()
      .positive({ message: "Select a valid borrowed vehicle request." }),
    decision: z.enum(["cleared", "rejected"], {
      message: "Select Verify & Clear or Reject.",
    }),
    remarks: z.string().trim().max(500, {
      message: "Remarks must be 500 characters or fewer.",
    }),
  })
  .superRefine((data, ctx) => {
    if (data.decision === "rejected" && data.remarks.length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["remarks"],
        message: "Enter a clear reason for rejecting this borrowed vehicle.",
      });
    }
  });

export type IrpBorrowedDecisionInput = z.infer<typeof irpBorrowedDecisionSchema>;
