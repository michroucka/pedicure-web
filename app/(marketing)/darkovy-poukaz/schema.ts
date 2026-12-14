import { z } from "zod";
import { nameSchema, PHONE_RE } from "@/lib/validation";
import { voucherAmountSchema } from "@/lib/vouchers/rules";

export const voucherOrderSchema = z.object({
    amount: voucherAmountSchema,
    name: nameSchema,
    email: z.string().trim().pipe(z.email("Zadejte platný e-mail")),
    // Optional - only in case a payment doesn't match and someone has to
    // call. Empty string from an untouched field counts as "not given".
    phone: z
        .string()
        .trim()
        .refine((phone) => phone === "" || PHONE_RE.test(phone), {
            message: "Zadejte platné telefonní číslo",
        }),
    terms: z.literal(true, {
        error: "Pro objednání je potřeba souhlas s obchodními podmínkami",
    }),
});

export type VoucherOrderInput = z.input<typeof voucherOrderSchema>;
