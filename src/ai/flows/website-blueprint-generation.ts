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

// Define the final output structure expected by the application
const FinalOutputCodeSnippetsSchema = z.record(
    z.string().min(1), // Key: file path (ensure non-empty)
    z.string()  // Value: code content
).describe('A map of file names (keys) to code snippets (values) for the website.');
export type FinalOutputCodeSnippets = z.infer<typeof FinalOutputCodeSnippetsSchema>;


// Define the schema the AI *actually* outputs
const AIOutputSchema = z.object({
  websiteStructure: z.string().describe('A hierarchical structure of the website, including pages and components, using markdown lists.'),
  codeSnippets: z.record(
    z.string().min(1), // Key: file path (ensure non-empty)
    z.string() // Value: code content
  ).describe('A map of file names (keys) to code snippets (values). Example: {"src/app/page.tsx": "...", "src/components/Header.tsx": "..."}. Ensure keys are valid file paths.'),
});


// Define the final output type combining the structure and the *parsed* code snippets
// ** Do not export the schema object directly from a 'use server' file **
const WebsiteBlueprintGenerationOutputSchema = z.object({
    websiteStructure: z.string(),
    codeSnippets: FinalOutputCodeSnippetsSchema,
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
    schema: AIOutputSchema, // Use the AI-specific output schema here
    format: 'json', // Ensure the output format is JSON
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
4.  Return the website structure (as a markdown string in 'websiteStructure') and the code snippets (as a **valid JSON object** in 'codeSnippets', where keys are full file paths and values are code strings). Ensure the keys in the JSON object exactly match the file paths mentioned in the websiteStructure. Example JSON object: {"src/app/page.tsx": "code...", "src/components/Header.tsx": "code..."}.

Prompt: {{{prompt}}}
`,
});

const websiteBlueprintGenerationFlow = ai.defineFlow<
  typeof WebsiteBlueprintGenerationInputSchema,
  typeof WebsiteBlueprintGenerationOutputSchema // Flow returns the *final* structure
>({
  name: 'websiteBlueprintGenerationFlow',
  inputSchema: WebsiteBlueprintGenerationInputSchema,
  outputSchema: WebsiteBlueprintGenerationOutputSchema, // Final output schema
  model: gemini15Flash, // Ensure the model is specified at the flow level as well
},
async input => {
  // Call the prompt which uses AIOutputSchema
  const {output} = await prompt(input);

  if (!output) {
    throw new Error("Failed to generate website blueprint: No output from AI model.");
  }

  // Validate the received code snippets against the expected record schema
  // The model output 'codeSnippets' should already be a JSON object due to format: 'json' and schema definition
  try {
    FinalOutputCodeSnippetsSchema.parse(output.codeSnippets);
  } catch (error) {
    console.error("Failed to validate code snippets structure:", error, "Raw code snippets object:", output.codeSnippets);
    throw new Error("Failed to process code snippets from AI. The structure might be invalid.");
  }

  // Construct the final output object conforming to WebsiteBlueprintGenerationOutputSchema
  // No JSON parsing needed if the model correctly outputs JSON
  const finalOutput: WebsiteBlueprintGenerationOutput = {
    websiteStructure: output.websiteStructure,
    codeSnippets: output.codeSnippets, // Use the already parsed object
  };

  return finalOutput;
});
