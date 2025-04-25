'use server';
/**
 * @fileOverview Generates a website blueprint and a preview HTML based on a user prompt.
 *
 * - websiteBlueprintGeneration - A function that generates a website blueprint and preview.
 * - WebsiteBlueprintGenerationInput - The input type for the websiteBlueprintGeneration function.
 * - WebsiteBlueprintGenerationOutput - The return type for the websiteBlueprintGeneration function.
 */

import {ai} from '@/ai/ai-instance';
import {z} from 'genkit';
import { gemini15Flash } from '@genkit-ai/googleai'; // Import the specific model

const WebsiteBlueprintGenerationInputSchema = z.object({
  prompt: z.string().describe('A prompt describing the website to create.'),
});
// Export the inferred type for input
export type WebsiteBlueprintGenerationInput = z.infer<typeof WebsiteBlueprintGenerationInputSchema>;


// Define the final output structure expected by the application for code snippets
const FinalOutputCodeSnippetsSchema = z.record(
    z.string().min(1).describe("File path (e.g., 'src/app/page.tsx')"), // Key: file path (ensure non-empty)
    z.string().describe("Code content for the file")  // Value: code content
).describe('A map of file names (keys) to code snippets (values) for the website.');
// Export the inferred type for code snippets
export type FinalOutputCodeSnippets = z.infer<typeof FinalOutputCodeSnippetsSchema>;


// Define the schema the AI *actually* outputs
const AIOutputSchema = z.object({
  websiteStructure: z.string().describe('A hierarchical structure of the website, including pages and components, using markdown lists.'),
  codeSnippets: FinalOutputCodeSnippetsSchema, // Use the refined schema here
  previewHtml: z.string().optional().describe('A self-contained HTML string representing a preview of the main page (src/app/page.tsx), including basic inline styles derived from the component structure and Tailwind classes. Should not include external scripts or complex JS beyond basic HTML structure.')
});


// Define the final output type combining the structure, code snippets, and preview HTML
const WebsiteBlueprintGenerationOutputSchema = z.object({
    websiteStructure: z.string(),
    codeSnippets: FinalOutputCodeSnippetsSchema,
    previewHtml: z.string().optional(), // Include preview HTML in the final output
});
// Export the inferred type for output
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
    schema: WebsiteBlueprintGenerationInputSchema, // Use the correct input schema name
  },
  output: {
    schema: AIOutputSchema, // Use the AI-specific output schema here
    format: 'json', // Ensure the output format is JSON
  },
  prompt: `You are an expert full-stack web developer specializing in Next.js and Tailwind CSS.

You will generate a website blueprint, code snippets, and a basic HTML preview based on the user's prompt.

Instructions:
1.  Analyze the prompt to understand the website's purpose and features.
2.  Design a basic website structure for a Next.js App Router application, including pages (under src/app/) and components (under src/components/). Represent this structure as a hierarchical markdown list (e.g., '- src/\n  - app/\n    - page.tsx\n  - components/\n    - Header.tsx'). Ensure paths are clear and follow Next.js App Router conventions.
3.  Generate code snippets for each file identified in the structure, including:
    *   Next.js App Router page layouts (e.g., 'src/app/page.tsx', 'src/app/about/page.tsx'). Default to React Server Components ('use server'; is not needed unless mutations/actions are involved, which is unlikely for basic structure). Import React where needed.
    *   React components (e.g., 'src/components/Header.tsx') using functional components. Prefer ShadCN UI components where appropriate (import from '@/components/ui/...'). Ensure components are self-contained or properly import other generated components.
    *   Basic Tailwind CSS styling using utility classes within the components. Use theme colors (e.g., bg-primary, text-accent-foreground) relying on the theme defined in 'src/app/globals.css'. Do **not** use arbitrary color classes like 'text-red-500' or hex codes.
    *   Ensure generated code follows modern React/Next.js best practices (TypeScript, functional components).
    *   Use lucide-react for icons (e.g., import { Home } from 'lucide-react';). Double-check icon existence.
4.  Generate a **self-contained HTML preview** ('previewHtml') based **only** on the content and structure of the main page component ('src/app/page.tsx').
    *   This HTML should be a single string containing basic HTML tags (<div>, <p>, <h1>, <img>, etc.).
    *   Translate the React component structure and Tailwind classes from 'src/app/page.tsx' into corresponding HTML and **inline CSS styles**. For example, a React component <div className="bg-primary text-primary-foreground p-4"> might translate to <div style="background-color: hsl(var(--primary)); color: hsl(var(--primary-foreground)); padding: 1rem;">...</div>. Use HSL values from the theme where possible for colors.
    *   Keep the HTML simple. **Do not** include <script> tags, external stylesheets, or complex JavaScript. Focus on representing the basic visual layout and text content. If images are used in the component, use placeholder URLs like https://picsum.photos/width/height.
    *   This preview is meant to be rendered directly in an iframe using srcdoc.
5.  Return the website structure (as a markdown string in 'websiteStructure'), the code snippets (as a **valid JSON object** in 'codeSnippets', where keys are full file paths and values are code strings), and the HTML preview string (in 'previewHtml'). Ensure the keys in the 'codeSnippets' JSON object exactly match the file paths mentioned in the 'websiteStructure'.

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
},
async input => {
  // Call the prompt which uses AIOutputSchema
  const {output} = await prompt(input);

  if (!output) {
    throw new Error("Failed to generate website blueprint: No output from AI model.");
  }

  // Validate the received code snippets against the expected record schema
  try {
    FinalOutputCodeSnippetsSchema.parse(output.codeSnippets);
  } catch (error) {
      const validationError = error instanceof z.ZodError ? error.errors : error;
      console.error("Failed to validate code snippets structure:", validationError, "Raw code snippets object:", JSON.stringify(output.codeSnippets, null, 2));
      throw new Error(`Failed to process code snippets from AI. The structure might be invalid. Details: ${JSON.stringify(validationError)}`);
  }

  // Construct the final output object conforming to WebsiteBlueprintGenerationOutputSchema
  const finalOutput: WebsiteBlueprintGenerationOutput = {
    websiteStructure: output.websiteStructure,
    codeSnippets: output.codeSnippets,
    previewHtml: output.previewHtml, // Include the preview HTML
  };

  return finalOutput;
});
