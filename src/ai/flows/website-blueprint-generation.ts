'use server';
/**
 * @fileOverview Generates a website blueprint based on a user prompt.
 *
 * - websiteBlueprintGeneration - A function that generates a website blueprint.
 * - WebsiteBlueprintGenerationInput - The input type for the websiteBlueprintGeneration function.
 * - WebsiteBlueprintGenerationOutput - The return type for the websiteBlueprintGeneration function.
 */

import {ai} from '@/ai/ai-instance';
import {z} from 'genkit';

const WebsiteBlueprintGenerationInputSchema = z.object({
  prompt: z.string().describe('A prompt describing the website to create.'),
});
export type WebsiteBlueprintGenerationInput = z.infer<typeof WebsiteBlueprintGenerationInputSchema>;

const WebsiteBlueprintGenerationOutputSchema = z.object({
  websiteStructure: z.string().describe('A hierarchical structure of the website, including pages and components.'),
  codeSnippets: z.record(z.string(), z.string()).describe('A map of file names to code snippets for the website.'),
});
export type WebsiteBlueprintGenerationOutput = z.infer<typeof WebsiteBlueprintGenerationOutputSchema>;

export async function websiteBlueprintGeneration(
  input: WebsiteBlueprintGenerationInput
): Promise<WebsiteBlueprintGenerationOutput> {
  return websiteBlueprintGenerationFlow(input);
}

const prompt = ai.definePrompt({
  name: 'websiteBlueprintGenerationPrompt',
  input: {
    schema: z.object({
      prompt: z.string().describe('A prompt describing the website to create.'),
    }),
  },
  output: {
    schema: z.object({
      websiteStructure: z.string().describe('A hierarchical structure of the website, including pages and components.'),
      codeSnippets: z.record(z.string(), z.string()).describe('A map of file names to code snippets for the website.'),
    }),
  },
  prompt: `You are an expert full-stack web developer.

You will generate a website blueprint and code snippets based on the user's prompt.

Instructions:
1.  Analyze the prompt to understand the website's purpose and features.
2.  Design a basic website structure, including pages and components, represented as a hierarchical structure.
3.  Generate code snippets for each component, including:
    *   Page layouts
    *   Component implementations (React components, etc.)
    *   Basic styling (CSS)
4.  Return the website structure and code snippets in the specified output schema.

Prompt: {{{prompt}}}
`,
});

const websiteBlueprintGenerationFlow = ai.defineFlow<
  typeof WebsiteBlueprintGenerationInputSchema,
  typeof WebsiteBlueprintGenerationOutputSchema
>({
  name: 'websiteBlueprintGenerationFlow',
  inputSchema: WebsiteBlueprintGenerationInputSchema,
  outputSchema: WebsiteBlueprintGenerationOutputSchema,
},
async input => {
  const {output} = await prompt(input);
  return output!;
});
