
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


// Define the schema the AI *actually* outputs - Use an array for code snippets
// Do NOT export schema objects from 'use server' files
const AICodeSnippetSchema = z.object({
    filePath: z.string().min(1).describe("Full file path (e.g., 'src/app/page.tsx')"),
    codeContent: z.string().describe("Code content for the file")
});

// Do NOT export schema objects from 'use server' files
const AIOutputSchema = z.object({
  websiteStructure: z.string().describe('A hierarchical structure of the website, including pages and components, using markdown lists.'),
  codeSnippets: z.array(AICodeSnippetSchema).describe('An array of objects, each containing a filePath and its corresponding codeContent.'),
  previewHtml: z.string().optional().describe('A self-contained HTML string representing a preview of the main page (src/app/page.tsx), including basic inline styles derived from the component structure and Tailwind classes. Should not include external scripts or complex JS beyond basic HTML structure.')
}).describe('The structured output expected from the AI model.');


// Define the final output structure expected by the application for code snippets
// Do NOT export schema objects from 'use server' files
const FinalOutputCodeSnippetsSchema = z.record(
    z.string().min(1).describe("File path (e.g., 'src/app/page.tsx')"), // Key: file path (ensure non-empty)
    z.string().describe("Code content for the file")  // Value: code content
).describe('A map of file names (keys) to code snippets (values) for the website.');
// Export the inferred type for code snippets
export type FinalOutputCodeSnippets = z.infer<typeof FinalOutputCodeSnippetsSchema>;


// Define the final output type combining the structure, code snippets (as a record), and preview HTML
// Do NOT export schema objects from 'use server' files
const WebsiteBlueprintGenerationOutputSchema = z.object({
    websiteStructure: z.string(),
    codeSnippets: FinalOutputCodeSnippetsSchema, // Final output uses the record schema
    previewHtml: z.string().optional(), // Include preview HTML in the final output
});
// Export the inferred type for output
export type WebsiteBlueprintGenerationOutput = z.infer<typeof WebsiteBlueprintGenerationOutputSchema>;


// Define the async function wrapper that calls the flow
export async function websiteBlueprintGeneration(
  input: WebsiteBlueprintGenerationInput
): Promise<WebsiteBlueprintGenerationOutput> {
  return websiteBlueprintGenerationFlow(input);
}

const prompt = ai.definePrompt({
  name: 'websiteBlueprintGenerationPrompt',
  model: gemini15Flash, // Explicitly specify the model
  input: {
    schema: WebsiteBlueprintGenerationInputSchema,
  },
  output: {
    schema: AIOutputSchema, // Use the AI-specific output schema here (with array for snippets)
    format: 'json', // Ensure the output format is JSON
  },
  prompt: `You are an expert full-stack web developer specializing in Next.js (App Router) and Tailwind CSS.

You will generate a website blueprint, **runnable** code snippets, and a basic HTML preview based on the user's prompt. The generated code must be functional within a standard Next.js project using the App Router and ShadCN UI components.

Instructions:
1.  **Analyze Prompt:** Understand the core requirements for the website.
2.  **Design Structure:**
    *   Create a logical file structure for a Next.js App Router application.
    *   Include necessary page files (e.g., 'src/app/page.tsx', 'src/app/about/page.tsx').
    *   **Crucially, include a 'src/app/layout.tsx' file.** If the structure involves subdirectories within 'src/app/' (e.g., 'src/app/dashboard/'), **also generate a 'layout.tsx' for each subdirectory** to ensure proper routing and structure.
    *   Include component files under 'src/components/' (e.g., 'src/components/Header.tsx').
    *   Represent the structure as a hierarchical markdown list. Ensure paths are accurate.
3.  **Generate Code Snippets:** Create code for *each* file in the structure.
    *   **Core Files:**
        *   'src/app/layout.tsx': Generate a basic root layout, importing 'globals.css' and setting up HTML/body tags.
        *   'src/app/page.tsx': Generate the main page component.
        *   Subdirectory 'layout.tsx' files: Generate layouts specific to their routes if needed.
    *   **Component Logic:**
        *   Use TypeScript and functional components.
        *   **Import React:** Always include 'import React from "react";' where JSX is used.
        *   **Client Components:** Add 'use client'; at the top of any component that uses React Hooks (useState, useEffect, etc.) or event handlers (onClick, onChange, etc.). Pages often need this if they are interactive. Server Components are the default otherwise.
        *   **Props:** Define props using TypeScript interfaces or types.
        *   **Default Exports:** Pages ('page.tsx') and Layouts ('layout.tsx') MUST have default exports.
    *   **Styling & UI:**
        *   Use Tailwind CSS utility classes for styling.
        *   **Use Theme Colors:** Rely *only* on theme variables defined in 'src/app/globals.css' (e.g., 'bg-primary', 'text-accent-foreground'). **Do not** use arbitrary classes like 'text-red-500' or hex codes.
        *   **ShadCN UI:** Prefer ShadCN UI components (imported from '@/components/ui/...'). Ensure correct usage and props.
        *   **Icons:** Use 'lucide-react' for icons (e.g., 'import { Home } from "lucide-react";'). Double-check icon names exist in the library.
    *   **Imports:** Ensure all necessary components, hooks, and utilities are imported correctly using relative paths (e.g., '@/components/ui/button', '@/components/Header').
    *   **Dependencies:** Use ONLY dependencies already available in a standard Next.js project with ShadCN setup (React, Next, Tailwind, clsx, tailwind-merge, lucide-react, ShadCN UI components, zod, genkit). Do **not** invent or assume other libraries.
    *   **Runnable Code:** Prioritize generating code that is syntactically correct and runnable. Avoid overly complex logic initially. Make sure layout.tsx and page.tsx files always have default exports. Ensure components used in pages/layouts are imported.
4.  **Generate HTML Preview:** Create a **self-contained HTML preview** ('previewHtml') based **only** on the structure and styles of the main page ('src/app/page.tsx').
    *   Translate React/JSX and Tailwind classes into basic HTML and **inline CSS styles**. Use HSL theme variables (e.g., 'style="background-color: hsl(var(--primary));"').
    *   Keep it simple: basic tags (div, p, h1, etc.). Use placeholder images ('https://picsum.photos/width/height').
    *   **Strictly No Scripts/External CSS:** Do not include <script> tags or <link> tags for external stylesheets.
    *   This preview is for direct rendering in an iframe 'srcdoc'.
5.  **Output Format:** Return the website structure (markdown string in 'websiteStructure'), code snippets (**valid JSON array** in 'codeSnippets' with 'filePath' and 'codeContent'), and HTML preview ('previewHtml'). 'filePath' values must match the structure. Ensure the output is valid JSON.

Prompt: {{{prompt}}}
`,
});

// Define the flow
const websiteBlueprintGenerationFlow = ai.defineFlow<
  typeof WebsiteBlueprintGenerationInputSchema,
  typeof WebsiteBlueprintGenerationOutputSchema // Flow returns the *final* structure (with record for snippets)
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

  // Convert the AI's code snippet array output to the record format expected by the application
  let convertedCodeSnippets: FinalOutputCodeSnippets = {};
  try {
    // Validate the array structure first
    const parsedSnippets = z.array(AICodeSnippetSchema).parse(output.codeSnippets);

    // Convert array to record
    convertedCodeSnippets = parsedSnippets.reduce((acc, snippet) => {
        // Basic validation for filePath just in case
        if (snippet.filePath && typeof snippet.filePath === 'string' && snippet.filePath.trim() !== '') {
             // Ensure generated layout/page files include basic React import if missing
            const isPageOrLayout = snippet.filePath.endsWith('page.tsx') || snippet.filePath.endsWith('layout.tsx');
            let code = snippet.codeContent ?? '';
            if (isPageOrLayout && !code.includes("import React from 'react'")) {
               code = `import React from 'react';\n${code}`;
            }
             // Ensure component files include React import if they use JSX
            if (snippet.filePath.endsWith('.tsx') && !isPageOrLayout && code.includes('<') && !code.includes("import React from 'react'")) {
               code = `import React from 'react';\n${code}`;
            }

            // Ensure layout.tsx and page.tsx have default exports
            if (isPageOrLayout && !/export\s+default\s+function/.test(code) && !/export\s+default\s+\w+;/.test(code)) {
                // Attempt to add a basic default export if missing - This is a fallback and might not always be correct
                console.warn(`Attempting to add missing default export to ${snippet.filePath}`);
                const componentNameMatch = code.match(/(?:function\s+(\w+)\s*\(|const\s+(\w+)\s*=\s*\(.*\)\s*=>)/); // Try matching function or const arrow function
                const resolvedName = componentNameMatch ? (componentNameMatch[1] || componentNameMatch[2]) : null;

                if (resolvedName) {
                     code += `\n\nexport default ${resolvedName};`;
                } else {
                    // Add a very basic default export if no function name found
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
      console.error("Failed to validate or convert code snippets structure:", validationError, "Raw AI code snippets:", JSON.stringify(output.codeSnippets, null, 2));
      throw new Error(`Failed to process code snippets from AI. The structure might be invalid. Details: ${JSON.stringify(validationError)}`);
  }


  // Construct the final output object conforming to WebsiteBlueprintGenerationOutputSchema
  const finalOutput: WebsiteBlueprintGenerationOutput = {
    websiteStructure: output.websiteStructure,
    codeSnippets: convertedCodeSnippets, // Use the converted record
    previewHtml: output.previewHtml, // Include the preview HTML
  };

  // Basic validation: Check if essential files are present
  if (!finalOutput.codeSnippets['src/app/layout.tsx']) {
     console.warn("Essential file 'src/app/layout.tsx' is missing in the generated blueprint.");
     // Optionally, throw an error or try to add a default one
     // throw new Error("Generation failed: Essential 'src/app/layout.tsx' is missing.");
     // Let's add a basic default layout if missing
     finalOutput.codeSnippets['src/app/layout.tsx'] = `import React from 'react';
import './globals.css';
import { Geist, Geist_Mono } from 'next/font/google';
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata = { // Basic metadata
  title: 'Generated Site',
  description: 'Website generated by AI',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={\`\${geistSans.variable} \${geistMono.variable} antialiased\`}>
        {children}
        <Toaster />
      </body>
    </html>
  );
}`;
  }
   if (!finalOutput.codeSnippets['src/app/page.tsx']) {
     console.warn("Essential file 'src/app/page.tsx' is missing in the generated blueprint.");
     // Optionally, throw an error
     // throw new Error("Generation failed: Essential 'src/app/page.tsx' is missing.");
     // Add a basic default page
     finalOutput.codeSnippets['src/app/page.tsx'] = `import React from 'react';

export default function HomePage() {
  return (
    <main className="p-4">
      <h1 className="text-2xl font-bold mb-4">Welcome</h1>
      <p>Content generated by AI. Replace this with your actual page content.</p>
    </main>
  );
}`;
   }


  return finalOutput;
});

// Only export types and the async function from a 'use server' file.
// Schemas were defined above but are not exported.
// export type { WebsiteBlueprintGenerationOutput, WebsiteBlueprintGenerationInput, FinalOutputCodeSnippets }; // Already exported via top-level export statements

