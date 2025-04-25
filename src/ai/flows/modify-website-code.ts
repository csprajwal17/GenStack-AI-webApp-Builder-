
'use server';
/**
 * @fileOverview Modifies existing website code based on user feedback.
 *
 * - modifyWebsiteCode - A function that takes existing code and user feedback to generate modifications.
 * - ModifyWebsiteCodeInput - The input type for the modifyWebsiteCode function.
 * - ModifyWebsiteCodeOutput - The return type for the modifyWebsiteCode function.
 */

import {ai} from '@/ai/ai-instance';
import {z} from 'genkit';
import { gemini15Flash } from '@genkit-ai/googleai';
// Import types from the generation flow
import type { FinalOutputCodeSnippets } from './website-blueprint-generation';

// --- Define Schemas Internally (Do Not Export) ---

// Define the schema for the final code snippets structure (used in input/output types)
const FinalOutputCodeSnippetsSchema = z.record(
    z.string().min(1).describe("File path"),
    z.string().describe("Code content")
).describe('A map of file names to code snippets.');

// Define the input schema for the modification flow
const ModifyWebsiteCodeInputSchema = z.object({
  originalPrompt: z.string().describe('The original prompt used to generate the website.'),
  currentCodeSnippets: FinalOutputCodeSnippetsSchema.describe('The current set of code snippets as a map/record.'),
  userFeedback: z.string().describe('The user\'s feedback or request for changes.'),
  currentWebsiteStructure: z.string().optional().describe('The current website structure markdown.'),
  currentPreviewHtml: z.string().optional().describe('The current HTML preview.'),
});

// Define the schema for AI code snippet output (array format)
const AICodeSnippetSchema = z.object({
    filePath: z.string().min(1).describe("Full file path"),
    codeContent: z.string().describe("Code content")
});

// Define the raw output schema expected from the AI (uses array for snippets)
const AIOutputSchema = z.object({
  websiteStructure: z.string().describe('Updated markdown structure.'),
  codeSnippets: z.array(AICodeSnippetSchema).describe('Updated JSON array of all website files.'),
  previewHtml: z.string().optional().describe('Updated self-contained HTML preview string.'),
}).describe('The raw structured output expected from the AI model after modification.');

// Define the final output schema for the flow (uses record for snippets)
const ModifyWebsiteCodeOutputSchema = z.object({
    websiteStructure: z.string(),
    codeSnippets: FinalOutputCodeSnippetsSchema, // Final output uses the record schema
    previewHtml: z.string().optional(),
});


// --- Export Types Only ---
export type ModifyWebsiteCodeInput = z.infer<typeof ModifyWebsiteCodeInputSchema>;
export type ModifyWebsiteCodeOutput = z.infer<typeof ModifyWebsiteCodeOutputSchema>;


// --- Wrapper Function ---
// Wrapper function to call the flow
export async function modifyWebsiteCode(
  input: ModifyWebsiteCodeInput
): Promise<ModifyWebsiteCodeOutput> {
  return modifyWebsiteCodeFlow(input);
}

// Define the input schema specifically for the prompt, including the stringified code
const ModifyCodePromptInputSchema = ModifyWebsiteCodeInputSchema.extend({
    stringifiedCodeSnippets: z.string().describe('The current code snippets as a JSON string.')
});


// --- Genkit Prompt Definition ---
// Define the prompt for modifying code
const modifyCodePrompt = ai.definePrompt({
  name: 'modifyWebsiteCodePrompt',
  model: gemini15Flash,
  input: {
    schema: ModifyCodePromptInputSchema, // Use the extended schema for prompt input
  },
  output: {
    schema: AIOutputSchema, // Expects the raw array output format from AI
    format: 'json',
  },
  prompt: `You are an expert full-stack web developer specializing in Next.js (App Router) and Tailwind CSS.
You previously generated a website blueprint based on an original prompt. The user now has feedback or wants modifications to the generated code.

Original Prompt:
{{{originalPrompt}}}

Current Code Snippets (as JSON string):
\`\`\`json
{{{stringifiedCodeSnippets}}}
\`\`\`
{{#if currentWebsiteStructure}}
Current Website Structure:
{{{currentWebsiteStructure}}}
{{/if}}

User Feedback/Modification Request:
{{{userFeedback}}}

Instructions:
1.  **Analyze Feedback:** Carefully understand the user's request and how it applies to the existing code and structure provided in 'stringifiedCodeSnippets'.
2.  **Apply Changes:** Modify the provided code snippets according to the feedback. This might involve:
    *   Changing component logic or styling.
    *   Adding, removing, or renaming files/components (update 'filePath' and 'codeContent'). Remember to update imports in other files if a file is renamed or moved.
    *   Correcting errors mentioned by the user.
3.  **Update Structure (if needed):** If file paths change, update the hierarchical markdown structure ('websiteStructure') accordingly.
4.  **Update Preview (if needed):** If the main page ('src/app/page.tsx') code changes significantly, regenerate the self-contained HTML preview ('previewHtml') reflecting these changes. Follow the original preview generation guidelines (inline styles, no scripts, HSL theme variables, placeholders).
5.  **Maintain Consistency:** Ensure all modifications adhere to the original coding guidelines (Next.js App Router, TypeScript, functional components, 'use client' where needed, React imports, default exports for pages/layouts, Tailwind CSS theme colors, ShadCN UI, lucide-react icons, correct imports, runnable code). Ensure all modified or new components/pages have necessary React imports ('import React from "react";') if they use JSX. Ensure pages/layouts have default exports.
6.  **Output Format:** Return the *complete, updated* blueprint including:
    *   'websiteStructure': Updated markdown structure.
    *   'codeSnippets': **Updated JSON array** of *all* website files, each with 'filePath' and 'codeContent'. Include ALL necessary files, not just the changed ones.
    *   'previewHtml': Updated self-contained HTML preview string (optional, but regenerate if main page changed).

Ensure the output is a valid JSON object matching the specified output schema.
`,
  // Removed Handlebars registry as JSON stringification is now done in the flow
});


// --- Genkit Flow Definition ---
// Define the flow for modifying code
const modifyWebsiteCodeFlow = ai.defineFlow<
  typeof ModifyWebsiteCodeInputSchema, // Flow takes the original input schema
  typeof ModifyWebsiteCodeOutputSchema // Flow returns the final structure
>(
  {
    name: 'modifyWebsiteCodeFlow',
    inputSchema: ModifyWebsiteCodeInputSchema,
    outputSchema: ModifyWebsiteCodeOutputSchema, // Final output schema
  },
  async (input) => {
    // Stringify the code snippets before passing to the prompt
    const stringifiedCodeSnippets = JSON.stringify(input.currentCodeSnippets, null, 2);

    // Prepare the input for the prompt, including the stringified code
    const promptInput: z.infer<typeof ModifyCodePromptInputSchema> = {
        ...input,
        stringifiedCodeSnippets,
    };

    // Call the modification prompt with the prepared input
    const { output } = await modifyCodePrompt(promptInput);

    if (!output) {
      throw new Error('Failed to modify website code: No output from AI model.');
    }

    // Convert the AI's code snippet array output to the record format
    let convertedCodeSnippets: FinalOutputCodeSnippets = {};
    try {
      // Validate the array structure first
      const parsedSnippets = z.array(AICodeSnippetSchema).parse(output.codeSnippets);

      // Convert array to record
      convertedCodeSnippets = parsedSnippets.reduce((acc, snippet) => {
        if (snippet.filePath && typeof snippet.filePath === 'string' && snippet.filePath.trim() !== '') {
           // Ensure generated layout/page files include basic React import if missing
           const isPageOrLayout = snippet.filePath.endsWith('page.tsx') || snippet.filePath.endsWith('layout.tsx');
           let code = snippet.codeContent ?? '';
           if ((isPageOrLayout || code.includes('<')) && !code.includes("import React from 'react'")) { // Add React import if JSX is used
              code = `import React from 'react';\n${code}`;
           }

           // Ensure layout.tsx and page.tsx have default exports
           if (isPageOrLayout && !/export\s+default\s+function/.test(code) && !/export\s+default\s+\w+;/.test(code)) {
               console.warn(`Attempting to add missing default export to ${snippet.filePath}`);
               const componentNameMatch = code.match(/(?:function\s+(\w+)\s*\(|const\s+(\w+)\s*=\s*\(.*\)\s*=>)/);
               const resolvedName = componentNameMatch ? (componentNameMatch[1] || componentNameMatch[2]) : null;
               if (resolvedName) {
                   code += `\n\nexport default ${resolvedName};`;
               } else {
                   const defaultCompName = snippet.filePath.endsWith('layout.tsx') ? 'Layout' : 'Page';
                   code += `\n\nexport default function ${defaultCompName}() { return <div>Generated ${defaultCompName}</div>; }`;
                   console.error(`Could not determine component name for default export in ${snippet.filePath}. Added a basic fallback.`);
               }
           }
           acc[snippet.filePath.trim()] = code;
        } else {
           console.warn(`Skipping snippet due to invalid or missing filePath: ${JSON.stringify(snippet)}`);
        }
        return acc;
      }, {} as FinalOutputCodeSnippets);

      // Validate the converted record structure
      FinalOutputCodeSnippetsSchema.parse(convertedCodeSnippets);

    } catch (error) {
        const validationError = error instanceof z.ZodError ? error.errors : error;
        console.error("Failed to validate or convert modified code snippets structure:", validationError, "Raw AI code snippets:", JSON.stringify(output.codeSnippets, null, 2));
        throw new Error(`Failed to process modified code snippets from AI. Details: ${JSON.stringify(validationError)}`);
    }

    // Construct the final output object
    const finalOutput: ModifyWebsiteCodeOutput = {
      websiteStructure: output.websiteStructure,
      codeSnippets: convertedCodeSnippets, // Use the converted record
      previewHtml: output.previewHtml,
    };

     // Basic validation: Check if essential files are present after modification
    if (!finalOutput.codeSnippets['src/app/layout.tsx']) {
        console.warn("Essential file 'src/app/layout.tsx' is missing after modification.");
        // Add a default one if missing
        finalOutput.codeSnippets['src/app/layout.tsx'] = `import React from 'react';
import './globals.css';
import { Geist, Geist_Mono } from 'next/font/google';
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata = { title: 'Modified Site', description: 'Website modified by AI' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={\`\${geistSans.variable} \${geistMono.variable} antialiased\`}>
        {children}
        <Toaster />
      </body>
    </html>
  );
}`;
    }
    if (!finalOutput.codeSnippets['src/app/page.tsx']) {
        console.warn("Essential file 'src/app/page.tsx' is missing after modification.");
         finalOutput.codeSnippets['src/app/page.tsx'] = `import React from 'react';

export default function HomePage() {
  return (
    <main className="p-4">
      <h1 className="text-2xl font-bold mb-4">Welcome (Modified)</h1>
      <p>Content modified by AI.</p>
    </main>
  );
}`;
    }


    return finalOutput;
  }
);
