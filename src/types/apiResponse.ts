import type { z } from 'zod';

import type { WbeditentityResponseSchema } from '../schemas/wikidata';

export type WbeditentityResponse = Partial<z.infer<typeof WbeditentityResponseSchema>> & {
    error?: {
        code?: string,
        info?: string,
        messages?: { name: string }[]
    };
};
