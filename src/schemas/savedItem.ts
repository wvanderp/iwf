import { z } from 'zod';
import {
    LabelAndDescriptionSchema, SiteLinkSchema, StatementSchema
} from '@wvanderp/wikibase-datamodel-types/zod';

import { ItemJSONSchema } from './wikidata';

/**
 * Creates the schema of a choice for one type of conflict.
 *
 * @param type The type of the conflict.
 * @param value The schema of the chosen value.
 * @returns The schema of the choice.
 * @example
 *     const schema = createChoiceSchema('label', LabelAndDescriptionSchema);
 */
function createChoiceSchema<Type extends string, Value extends z.ZodType>(type: Type, value: Value) {
    return z.object({
        type: z.literal(type),
        /** The statement ID, language or site. */
        key: z.string(),
        /** Identifies the three versions the choice was made for. */
        versions: z.string(),
        /** The chosen value. It is absent when the choice is to remove the part. */
        value: value.optional()
    });
}

export const SavedChoiceSchema = z.discriminatedUnion('type', [
    createChoiceSchema('statement', StatementSchema),
    createChoiceSchema('label', LabelAndDescriptionSchema),
    createChoiceSchema('description', LabelAndDescriptionSchema),
    createChoiceSchema('siteLink', SiteLinkSchema)
]);

export const SavedItemSchema = z.object({
    /** The version of this format, so that a later version of the library can still read it. */
    version: z.literal(1),
    item: ItemJSONSchema,
    original: ItemJSONSchema.optional(),
    choices: z.array(SavedChoiceSchema)
});

/** A choice made for one conflict. */
export type SavedChoice = z.infer<typeof SavedChoiceSchema>;

/**
 * An edited item together with its original and the choices made for conflicts.
 * It is plain JSON: store it as it is, and restore it with `Item.fromSaved()`.
 */
export type SavedItem = z.infer<typeof SavedItemSchema>;
