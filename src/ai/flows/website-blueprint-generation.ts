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
import { gemini15Flash } from '@genkit-ai/googleai'; // Import the specific model

const WebsiteBlueprintGenerationInputSchema = z.object({
  prompt: z.string().describe('A prompt describing the website to create.'),
});
export type WebsiteBlueprintGenerationInput = z.infer<typeof WebsiteBlueprintGenerationInputSchema>;

const WebsiteBlueprintGenerationOutputSchema = z.object({
  websiteStructure: z.string().describe('A hierarchical structure of the website, including pages and components, using markdown lists.'),
  codeSnippets: z.record(
      z.string().describe('The full file path (e.g., src/app/page.tsx)'), // Key description
      z.string().describe('The code content for the file.') // Value description
    )
    .describe('A map of file names (keys) to code snippets (values) for the website. Each key is a file path and each value is the corresponding code content.'),
});
export type WebsiteBlueprintGenerationOutput = z.infer<typeof WebsiteBlueprintGenerationOutputSchema>;

export async function websiteBlueprintGeneration(
  input: WebsiteBlueprintGenerationInput
): Promise<WebsiteBlueprintGenerationOutput> {
  return websiteBlueprintGenerationFlow(input);
}

const prompt = ai.definePrompt({
  name: 'websiteBlueprintGenerationPrompt',
  model: gemini15Flash, // Explicitly specify the model
  input: {
    schema: z.object({
      prompt: z.string().describe('A prompt describing the website to create.'),
    }),
  },
  output: {
    schema: WebsiteBlueprintGenerationOutputSchema, // Use the updated schema here
  },
  prompt: `You are an expert full-stack web developer.

You will generate a website blueprint and code snippets based on the user's prompt.

Instructions:
1.  Analyze the prompt to understand the website's purpose and features.
2.  Design a basic website structure, including pages and components, represented as a hierarchical structure using markdown lists (e.g., '- src/\n  - app/\n    - page.tsx\n  - components/\n    - Header.tsx'). Ensure paths are clear and follow Next.js App Router conventions.
3.  Generate code snippets for each file identified in the structure, including:
    *   Next.js App Router page layouts (e.g., src/app/page.tsx, src/app/about/page.tsx)
    *   React components (e.g., src/components/Header.tsx) using functional components and hooks. Prefer ShadCN UI components where appropriate from "@/components/ui/...".
    *   Basic Tailwind CSS styling using utility classes within the components. Use theme colors (e.g., bg-primary, text-accent-foreground) where applicable, relying on the theme defined in src/app/globals.css. Do not use arbitrary color classes like 'text-red-500'.
    *   Ensure generated code follows modern React/Next.js best practices (TypeScript, RSC by default, etc.).
    *   Use lucide-react for icons (e.g., import { Home } from 'lucide-react';).
4.  Return the website structure (as a markdown string) and code snippets (as a map where keys are full file paths and values are code strings) in the specified output schema. Ensure the keys in the codeSnippets map exactly match the file paths mentioned in the websiteStructure.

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
  model: gemini15Flash, // Ensure the model is specified at the flow level as well if the prompt doesn't inherit it
},
async input => {
  const {output} = await prompt(input);
  if (!output) {
    throw new Error("Failed to generate website blueprint: No output from AI model.");
  }
  // Basic validation: Ensure codeSnippets is an object
  if (typeof output.codeSnippets !== 'object' || output.codeSnippets === null) {
     console.warn("AI output for codeSnippets is not an object:", output.codeSnippets);
     output.codeSnippets = {}; // Default to empty object if invalid
  }
  return output;
});

