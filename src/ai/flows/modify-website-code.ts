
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

const FinalOutputCodeSnippetsSchema = z.record(
    z.string().min(1).describe("File path"),
    z.string().describe("Code content")
).describe('A map of file names to code snippets.');

const ModifyWebsiteCodeInputSchema = z.object({
  originalPrompt: z.string().describe('The original prompt used to generate the website.'),
  currentCodeSnippets: FinalOutputCodeSnippetsSchema.describe('The current set of code snippets as a map/record (file path -> code content). This represents the **entire current state** of the codebase.'),
  userFeedback: z.string().describe('The user\'s specific feedback or request for changes (e.g., errors to fix, features to add, style changes).'),
  currentWebsiteStructure: z.string().optional().describe('The current website structure markdown (optional, for context).'),
  currentPreviewHtml: z.string().optional().describe('The current HTML preview (optional, for context).'),
});


const AICodeSnippetSchema = z.object({
    filePath: z.string().min(1).describe("Full file path (e.g., 'src/app/page.tsx')"),
    codeContent: z.string().describe("Complete and runnable code content for the file")
}).describe("Represents a single file with its path and code content.");


const AIOutputSchema = z.object({
  websiteStructure: z.string().describe('Updated markdown structure reflecting any file path changes (add/remove/rename). Should match the file paths in the returned codeSnippets.'),
  codeSnippets: z.array(AICodeSnippetSchema).describe('**COMPLETE and updated** JSON array of *all* website files, including unchanged ones, reflecting the modifications. CRITICAL: Return ALL files from the input `currentCodeSnippets` map, modified or not.'),
  previewHtml: z.string().optional().describe('Updated self-contained HTML preview string for `src/app/page.tsx` **only if** its visual output is expected to change significantly due to the modifications. Otherwise, omit this field.'),
}).describe('The raw structured output expected from the AI model after modification.');


const ModifyWebsiteCodeOutputSchema = z.object({
    websiteStructure: z.string(),
    codeSnippets: FinalOutputCodeSnippetsSchema, // Final output uses the record schema
    previewHtml: z.string().optional(),
});


// --- Export Types Only ---
export type ModifyWebsiteCodeInput = z.infer<typeof ModifyWebsiteCodeInputSchema>;
export type ModifyWebsiteCodeOutput = z.infer<typeof ModifyWebsiteCodeOutputSchema>;


// --- Wrapper Function ---
export async function modifyWebsiteCode(
  input: ModifyWebsiteCodeInput
): Promise<ModifyWebsiteCodeOutput> {
  return modifyWebsiteCodeFlow(input);
}

// Define the input schema specifically for the prompt, including the stringified code
const ModifyCodePromptInputSchema = ModifyWebsiteCodeInputSchema.extend({
    stringifiedCodeSnippets: z.string().describe('The current code snippets stringified as a JSON map (filePath -> codeContent). This represents the entire current codebase.')
});


// --- Genkit Prompt Definition ---
const modifyCodePrompt = ai.definePrompt({
  name: 'modifyWebsiteCodePrompt',
  model: gemini15Flash,
  input: {
    schema: ModifyCodePromptInputSchema,
  },
  output: {
    schema: AIOutputSchema,
    format: 'json',
  },
  prompt: `You are an expert full-stack web developer specializing in Next.js (App Router), React, TypeScript, and Tailwind CSS.
You previously generated website code based on an original prompt. The user now has feedback or wants modifications to the **existing code provided**.

**Original Prompt (for context):**
\`\`\`
{{{originalPrompt}}}
\`\`\`

**Current Code Snippets (Stringified JSON map: filePath -> codeContent):**
\`\`\`json
{{{stringifiedCodeSnippets}}}
\`\`\`

{{#if currentWebsiteStructure}}
**Current Website Structure (Markdown, for context):**
\`\`\`markdown
{{{currentWebsiteStructure}}}
\`\`\`
{{/if}}

{{#if currentPreviewHtml}}
**Current Preview HTML (Optional, for context):**
\`\`\`html
{{{currentPreviewHtml}}}
\`\`\`
{{/if}}

**User Feedback/Modification Request:**
\`\`\`
{{{userFeedback}}}
\`\`\`

**Instructions:**

1.  **Analyze Feedback:** Carefully understand the user's request and how it applies to the **existing code provided** in \`stringifiedCodeSnippets\`. Identify the specific files and code sections that need modification based **only** on the feedback.
2.  **Apply Changes:** Modify the necessary code snippets according to the feedback. This might involve:
    *   Changing component logic, props, or state management.
    *   Updating styling using **Tailwind CSS theme variables** (e.g., \`bg-primary\`, not \`bg-blue-500\`). Use the \`cn\` utility for conditional classes.
    *   Adding, removing, or renaming files/components **if explicitly requested**.
    *   **CRITICAL:** If a file path changes (add/remove/rename), update the \`filePath\` and ensure **all import statements** referencing that file in *other* files are updated accordingly.
    *   Correcting errors mentioned by the user or identified during analysis.
    *   Adding new features or components **only if requested**.
3.  **Maintain Consistency & Quality:**
    *   **React Imports:** Ensure \`import React from 'react';\` is present in *all* \`.tsx\` files using JSX.
    *   **Default Exports:** Ensure *all* Page (\`page.tsx\`) and Layout (\`layout.tsx\`) files have a correct default export.
    *   **Imports:** Verify all imports use correct alias paths (\`@/components/ui/...\`, \`@/components/...\`, \`@/lib/...\`) and are necessary. Remove unused imports.
    *   **'use client':** Only add \`'use client';\` where necessary (hooks, event handlers).
    *   **Theme Colors:** Strictly use Tailwind theme variables (e.g., \`text-foreground\`, \`bg-accent\`). **NO** hardcoded Tailwind classes like \`text-red-500\` or hex codes.
    *   **Responsiveness:** Ensure changes maintain or improve responsiveness. Use Tailwind's responsive modifiers (e.g., \`md:p-8\`, \`lg:grid-cols-2\`).
    *   **Accessibility:** Maintain or improve accessibility (semantic HTML, ARIA attributes).
    *   **\`cn\` Utility:** Use the \`cn\` utility (\`import { cn } from '@/lib/utils';\`) for conditional class names.
    *   **Runnable Code:** The final code for *all* files must be syntactically correct and runnable.
4.  **Update Structure (if needed):** If file paths were added, removed, or renamed, update the hierarchical markdown structure (\`websiteStructure\`) to accurately reflect the *new* complete file structure. Otherwise, return the original structure or omit if not provided initially.
5.  **Update Preview (if needed):**
    *   Evaluate if modifications to \`src/app/page.tsx\` (or its imported components) **significantly alter the visual output**.
    *   If yes, regenerate the self-contained HTML preview (\`previewHtml\`) following the original guidelines (inline styles from Tailwind/theme, HSL vars, placeholders, no scripts/external CSS).
    *   If no significant visual change, **omit** the \`previewHtml\` field in your JSON output.
6.  **Output Format:** Return the **complete, updated** blueprint as a valid JSON object matching the specified output schema:
    *   \`websiteStructure\`: Updated markdown structure (only if file paths changed).
    *   \`codeSnippets\`: **JSON array** of objects (\`filePath\`, \`codeContent\`). **CRITICAL:** This array MUST contain **ALL** files from the input \`stringifiedCodeSnippets\`, including both modified and **unchanged** files, reflecting the complete codebase state after modifications. Do **NOT** omit unchanged files.
    *   \`previewHtml\`: Optional updated self-contained HTML preview string (only include if regenerated due to significant visual changes in \`src/app/page.tsx\`).

**Self-Correction Checklist Before Outputting:**
*   Did I update import paths in other files if a file was renamed/moved?
*   Does every \`.tsx\` file with JSX have \`import React from 'react';\`?
*   Does every \`page.tsx\` and \`layout.tsx\` have a default export?
*   Are all imports using correct alias paths (\`@/...\`)?
*   Did I only use Tailwind theme colors (e.g., \`bg-primary\`, \`text-muted-foreground\`)? No hardcoded colors?
*   Did I use responsive Tailwind classes (e.g., \`md:p-8\`)?
*   Is the \`codeSnippets\` array **complete**, containing *all* original files (modified or unmodified)?
*   Did I only include \`previewHtml\` if \`src/app/page.tsx\`'s visual output changed significantly?
*   Is the output valid JSON according to the schema?
*   Does the \`websiteStructure\` accurately reflect the file paths in the returned \`codeSnippets\`?
`,
});


// --- Genkit Flow Definition ---
const modifyWebsiteCodeFlow = ai.defineFlow<
  typeof ModifyWebsiteCodeInputSchema,
  typeof ModifyWebsiteCodeOutputSchema
>(
  {
    name: 'modifyWebsiteCodeFlow',
    inputSchema: ModifyWebsiteCodeInputSchema,
    outputSchema: ModifyWebsiteCodeOutputSchema,
  },
  async (input) => {
    // Stringify the code snippets record for the prompt input
    const stringifiedCodeSnippets = JSON.stringify(input.currentCodeSnippets, null, 2);

    // Prepare the input for the prompt
    const promptInput: z.infer<typeof ModifyCodePromptInputSchema> = {
        originalPrompt: input.originalPrompt,
        currentCodeSnippets: input.currentCodeSnippets, // Pass original record here
        stringifiedCodeSnippets: stringifiedCodeSnippets, // Pass stringified version for the prompt template
        userFeedback: input.userFeedback,
        currentWebsiteStructure: input.currentWebsiteStructure,
        currentPreviewHtml: input.currentPreviewHtml,
    };


    // Call the modification prompt with the prepared input
    const { output } = await modifyCodePrompt(promptInput);

    if (!output) {
      throw new Error('Failed to modify website code: No output from AI model.');
    }

     // Validate the raw AI output structure before proceeding
     try {
        AIOutputSchema.parse(output);
     } catch (error) {
        const validationError = error instanceof z.ZodError ? error.errors : error;
        console.error("Raw AI output failed validation:", validationError, "Raw AI Output:", JSON.stringify(output, null, 2));
        throw new Error(`AI output structure is invalid. Details: ${JSON.stringify(validationError)}`);
     }


    // Convert the AI's code snippet array output back to the record format
    let convertedCodeSnippets: FinalOutputCodeSnippets = {};
    try {
      // Validate the array structure first
      const parsedSnippets = z.array(AICodeSnippetSchema).parse(output.codeSnippets);

      // Convert array to record, applying minor corrections
      convertedCodeSnippets = parsedSnippets.reduce((acc, snippet) => {
        if (snippet.filePath && typeof snippet.filePath === 'string' && snippet.filePath.trim() !== '') {
           const trimmedPath = snippet.filePath.trim();
           let code = snippet.codeContent ?? '';

           // Ensure React import if JSX is present
           if (trimmedPath.endsWith('.tsx') && code.includes('<') && !code.match(/import\s+React\s*(,\s*{.*})?\s+from\s+['"]react['"]/)) {
              console.warn(`Attempting to add missing React import to ${trimmedPath}`);
              code = `import React from 'react';\n${code}`;
           }

           // Ensure default export for pages and layouts
           const isPageOrLayout = trimmedPath.endsWith('page.tsx') || trimmedPath.endsWith('layout.tsx');
            if (isPageOrLayout && !/export\s+default\s+(function|\w+|React\.FC)/.test(code)) {
                 console.warn(`Attempting to add missing default export to ${trimmedPath}`);
                  const componentNameMatch = code.match(/(?:function\s+(\w+)\s*\(|const\s+(\w+)\s*[:=]\s*(?:React\.FC|<.*>\s*\(.*\)\s*=>|\(.*\)\s*=>))/);
                 const resolvedName = componentNameMatch ? (componentNameMatch[1] || componentNameMatch[2]) : null;
                 if (resolvedName) {
                      code += `\n\nexport default ${resolvedName};`;
                      console.log(`Added default export for ${resolvedName} in ${trimmedPath}`);
                 } else {
                      const defaultCompName = trimmedPath.includes('layout.tsx') ? 'Layout' : 'Page';
                       code += `\n\n// Added basic default export by Flow\nexport default function ${defaultCompName}() { return <div>Generated ${defaultCompName}</div>; }`;
                       console.error(`Could not determine component name for default export in ${trimmedPath}. Added a basic fallback.`);
                 }
             }
           acc[trimmedPath] = code;
        } else {
           console.warn(`Skipping snippet due to invalid or missing filePath: ${JSON.stringify(snippet)}`);
        }
        return acc;
      }, {} as FinalOutputCodeSnippets);

        // CRITICAL CHECK: Ensure all original files are present in the output from the AI
        const inputFilePaths = Object.keys(input.currentCodeSnippets);
        const outputFilePaths = Object.keys(convertedCodeSnippets);
        const missingFiles = inputFilePaths.filter(path => !outputFilePaths.includes(path));

        if (missingFiles.length > 0) {
            console.warn(`AI response is missing ${missingFiles.length} original files: ${missingFiles.join(', ')}. Re-adding them from input.`);
            // Add back missing files from the original input to prevent data loss
            missingFiles.forEach(path => {
                convertedCodeSnippets[path] = input.currentCodeSnippets[path];
            });
        }


      // Validate the final converted record structure
      FinalOutputCodeSnippetsSchema.parse(convertedCodeSnippets);

    } catch (error) {
        const validationError = error instanceof z.ZodError ? error.errors : error;
        console.error("Failed to validate or convert modified code snippets structure:", validationError, "Raw AI code snippets:", JSON.stringify(output.codeSnippets, null, 2));
        throw new Error(`Failed to process modified code snippets from AI. Details: ${JSON.stringify(validationError)}`);
    }


    // --- Fallback Generation for Essential Files (If somehow deleted by AI) ---
    const ensureFileExists = (filePath: string, defaultContent: string) => {
        if (!convertedCodeSnippets[filePath]) {
            console.warn(`Essential file '${filePath}' is missing after modification. Adding default.`);
            convertedCodeSnippets[filePath] = defaultContent;
             if (!output.websiteStructure.includes(filePath)) {
                console.warn(`Adding '${filePath}' to websiteStructure fallback.`);
                output.websiteStructure += `\n- ${filePath}`;
             }
        }
    };

      // Default globals.css content
  const defaultGlobalsCss = `@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 224 71.4% 4.1%; /* Dark blue */
    --foreground: 210 20% 98%; /* Light gray */
    --card: 224 71.4% 4.1%;
    --card-foreground: 210 20% 98%;
    --popover: 224 71.4% 4.1%;
    --popover-foreground: 210 20% 98%;
    --primary: 173 58.3% 53.1%; /* Teal */
    --primary-foreground: 220.9 39.3% 11%; /* Dark text for contrast on teal */
    --secondary: 215 27.9% 16.9%;
    --secondary-foreground: 210 20% 98%;
    --muted: 215 27.9% 16.9%;
    --muted-foreground: 217.9 10.6% 64.9%;
    --accent: 210 20% 98%; /* Light gray - Often used for hover/active states */
    --accent-foreground: 220.9 39.3% 11%; /* Darker text for contrast on light gray accent */
    --destructive: 0 62.8% 30.6%;
    --destructive-foreground: 210 20% 98%;
    --border: 215 27.9% 16.9%;
    --input: 215 27.9% 16.9%;
    --ring: 173 58.3% 53.1%; /* Teal for focus rings */
    --radius: 0.5rem;
    --chart-1: 220 70% 50%;
    --chart-2: 160 60% 45%;
    --chart-3: 30 80% 55%;
    --chart-4: 280 65% 60%;
    --chart-5: 340 75% 55%;
     --sidebar-background: 224 71.4% 4.1%; /* Dark blue */
    --sidebar-foreground: 210 20% 98%; /* Light gray */
    --sidebar-primary: 173 58.3% 53.1%; /* Teal */
    --sidebar-primary-foreground: 220.9 39.3% 11%;
    --sidebar-accent: 215 27.9% 16.9%;
    --sidebar-accent-foreground: 210 20% 98%;
    --sidebar-border: 215 27.9% 16.9%;
    --sidebar-ring: 173 58.3% 53.1%; /* Teal */
  }

  .dark {
    --background: 224 71.4% 4.1%; /* Dark blue */
    --foreground: 210 20% 98%; /* Light gray */
    --card: 224 71.4% 4.1%;
    --card-foreground: 210 20% 98%;
    --popover: 224 71.4% 4.1%;
    --popover-foreground: 210 20% 98%;
    --primary: 173 58.3% 53.1%; /* Teal */
    --primary-foreground: 220.9 39.3% 11%; /* Dark text for contrast on teal */
    --secondary: 215 27.9% 16.9%;
    --secondary-foreground: 210 20% 98%;
    --muted: 215 27.9% 16.9%;
    --muted-foreground: 217.9 10.6% 64.9%;
    --accent: 210 20% 98%; /* Light gray - Often used for hover/active states */
    --accent-foreground: 220.9 39.3% 11%; /* Darker text for contrast on light gray accent */
    --destructive: 0 62.8% 30.6%;
    --destructive-foreground: 210 20% 98%;
    --border: 215 27.9% 16.9%;
    --input: 215 27.9% 16.9%;
    --ring: 173 58.3% 53.1%; /* Teal */
    --chart-1: 220 70% 50%;
    --chart-2: 160 60% 45%;
    --chart-3: 30 80% 55%;
    --chart-4: 280 65% 60%;
    --chart-5: 340 75% 55%;
     --sidebar-background: 224 71.4% 4.1%; /* Dark blue */
    --sidebar-foreground: 210 20% 98%; /* Light gray */
    --sidebar-primary: 173 58.3% 53.1%; /* Teal */
    --sidebar-primary-foreground: 220.9 39.3% 11%;
    --sidebar-accent: 215 27.9% 16.9%;
    --sidebar-accent-foreground: 210 20% 98%;
    --sidebar-border: 215 27.9% 16.9%;
    --sidebar-ring: 173 58.3% 53.1%; /* Teal */
  }
}

@layer base {
  * {
    @apply border-border;
  }
  body {
    @apply bg-background text-foreground;
    font-feature-settings: "rlig" 1, "calt" 1;
  }
}`;
  ensureFileExists('src/app/globals.css', defaultGlobalsCss);

  // Default tailwind.config.ts content
    const defaultTailwindConfig = `import type { Config } from "tailwindcss";

const config = {
    darkMode: ["class"],
    content: [
        './pages/**/*.{ts,tsx}',
        './components/**/*.{ts,tsx}',
        './app/**/*.{ts,tsx}',
        './src/**/*.{ts,tsx}',
	],
    prefix: "",
    theme: {
        container: {
            center: true,
            padding: "2rem",
            screens: {
                "2xl": "1400px",
            },
        },
        extend: {
            colors: {
                border: "hsl(var(--border))",
                input: "hsl(var(--input))",
                ring: "hsl(var(--ring))",
                background: "hsl(var(--background))",
                foreground: "hsl(var(--foreground))",
                primary: {
                    DEFAULT: "hsl(var(--primary))",
                    foreground: "hsl(var(--primary-foreground))",
                },
                secondary: {
                    DEFAULT: "hsl(var(--secondary))",
                    foreground: "hsl(var(--secondary-foreground))",
                },
                destructive: {
                    DEFAULT: "hsl(var(--destructive))",
                    foreground: "hsl(var(--destructive-foreground))",
                },
                muted: {
                    DEFAULT: "hsl(var(--muted))",
                    foreground: "hsl(var(--muted-foreground))",
                },
                accent: {
                    DEFAULT: "hsl(var(--accent))",
                    foreground: "hsl(var(--accent-foreground))",
                },
                popover: {
                    DEFAULT: "hsl(var(--popover))",
                    foreground: "hsl(var(--popover-foreground))",
                },
                card: {
                    DEFAULT: "hsl(var(--card))",
                    foreground: "hsl(var(--card-foreground))",
                },
                 chart: {
                  '1': 'hsl(var(--chart-1))',
                  '2': 'hsl(var(--chart-2))',
                  '3': 'hsl(var(--chart-3))',
                  '4': 'hsl(var(--chart-4))',
                  '5': 'hsl(var(--chart-5))'
                },
                sidebar: {
                  DEFAULT: 'hsl(var(--sidebar-background))',
                  foreground: 'hsl(var(--sidebar-foreground))',
                  primary: 'hsl(var(--sidebar-primary))',
                  'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
                  accent: 'hsl(var(--sidebar-accent))',
                  'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
                  border: 'hsl(var(--sidebar-border))',
                  ring: 'hsl(var(--sidebar-ring))'
                }
            },
            borderRadius: {
                lg: "var(--radius)",
                md: "calc(var(--radius) - 2px)",
                sm: "calc(var(--radius) - 4px)",
            },
            keyframes: {
                "accordion-down": {
                    from: { height: "0" },
                    to: { height: "var(--radix-accordion-content-height)" },
                },
                "accordion-up": {
                    from: { height: "var(--radix-accordion-content-height)" },
                    to: { height: "0" },
                },
            },
            animation: {
                "accordion-down": "accordion-down 0.2s ease-out",
                "accordion-up": "accordion-up 0.2s ease-out",
            },
            fontFamily: {
                sans: ["var(--font-geist-sans)"],
                mono: ["var(--font-geist-mono)"],
            },
        },
    },
    plugins: [require("tailwindcss-animate")],
} satisfies Config;

export default config;`;
  ensureFileExists('tailwind.config.ts', defaultTailwindConfig);

    // Default src/lib/utils.ts
   const defaultUtilsTs = `import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}`;
  ensureFileExists('src/lib/utils.ts', defaultUtilsTs);

  // Default layout.tsx content
    const defaultLayoutTsx = `import React from 'react';
import './globals.css';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import type { Metadata } from 'next';
import { Toaster } from "@/components/ui/toaster";
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Modified Site', description: 'Website modified by AI' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={\`dark \${GeistSans.variable} \${GeistMono.variable}\`} suppressHydrationWarning>
       <body className={cn(
        "min-h-screen bg-background font-sans antialiased",
        // GeistSans.variable, // Already applied in html tag
        // GeistMono.variable
      )}>
        {children}
        <Toaster />
      </body>
    </html>
  );
}`;
    ensureFileExists('src/app/layout.tsx', defaultLayoutTsx);

    // Default page.tsx content
    const defaultPageTsx = `import React from 'react';
import { cn } from '@/lib/utils'; // Import cn for potential future use

export default function HomePage() {
  return (
    <main className={cn("flex min-h-screen flex-col items-center justify-center p-8 md:p-24")}>
      <h1 className="text-3xl md:text-4xl font-bold mb-4 text-primary text-center">Welcome (Modified)</h1>
      <p className="text-base md:text-lg text-muted-foreground text-center">Content modified by AI.</p>
    </main>
  );
}`;
     ensureFileExists('src/app/page.tsx', defaultPageTsx);
    // --- End Fallback Generation ---


    // Construct the final output object
    // Use the AI-generated preview if available, otherwise fallback to the previous preview
    const finalOutput: ModifyWebsiteCodeOutput = {
      websiteStructure: output.websiteStructure,
      codeSnippets: convertedCodeSnippets, // Use the converted record with fallbacks
      // Use the AI's preview if it exists AND is different from the input preview.
      // Otherwise, use the input preview (or undefined if none was provided initially).
      previewHtml: (output.previewHtml && output.previewHtml !== input.currentPreviewHtml)
                     ? output.previewHtml
                     : input.currentPreviewHtml,
    };


    return finalOutput;
  }
);

