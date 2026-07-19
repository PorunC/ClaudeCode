import { z } from 'zod/v4'
import { lazySchema } from '../../utils/lazySchema.js'

export const inputSchema = lazySchema(() =>
  z.object({
    server: z
      .string()
      .optional()
      .describe('Optional server name to filter resources by'),
  }),
)
export type InputSchema = ReturnType<typeof inputSchema>

export const outputSchema = lazySchema(() =>
  z.array(
    z.object({
      uri: z.string().describe('Resource URI'),
      name: z.string().describe('Resource name'),
      mimeType: z.string().optional().describe('MIME type of the resource'),
      description: z.string().optional().describe('Resource description'),
      server: z.string().describe('Server that provides this resource'),
    }),
  ),
)
export type OutputSchema = ReturnType<typeof outputSchema>
export type Output = z.infer<OutputSchema>
