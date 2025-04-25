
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
// Do NOT export schema objects from 'use server' files
const FinalOutputCodeSnippetsSchema = z.record(
    z.string().min(1).describe("File path"),
    z.string().describe("Code content")
).describe('A map of file names to code snippets.');

// Define the input schema for the modification flow
// Do NOT export schema objects from 'use server' files
const ModifyWebsiteCodeInputSchema = z.object({
  originalPrompt: z.string().describe('The original prompt used to generate the website.'),
  currentCodeSnippets: FinalOutputCodeSnippetsSchema.describe('The current set of code snippets as a map/record (file path -> code content).'),
  userFeedback: z.string().describe('The user\'s feedback or request for changes.'),
  currentWebsiteStructure: z.string().optional().describe('The current website structure markdown (optional).'),
  currentPreviewHtml: z.string().optional().describe('The current HTML preview (optional).'),
});

// Define the schema for AI code snippet output (array format)
// Do NOT export schema objects from 'use server' files
const AICodeSnippetSchema = z.object({
    filePath: z.string().min(1).describe("Full file path (e.g., 'src/app/page.tsx')"),
    codeContent: z.string().describe("Code content for the file")
}).describe("Represents a single file with its path and code content.");


// Define the raw output schema expected from the AI (uses array for snippets)
// Do NOT export schema objects from 'use server' files
const AIOutputSchema = z.object({
  websiteStructure: z.string().describe('Updated markdown structure reflecting any file path changes.'),
  codeSnippets: z.array(AICodeSnippetSchema).describe('**Complete and updated** JSON array of *all* website files, including unchanged ones, reflecting the modifications.'),
  previewHtml: z.string().optional().describe('Updated self-contained HTML preview string for src/app/page.tsx if its content or structure changed significantly.'),
}).describe('The raw structured output expected from the AI model after modification.');


// Define the final output schema for the flow (uses record for snippets)
// Do NOT export schema objects from 'use server' files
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
// Do NOT export schema objects from 'use server' files
const ModifyCodePromptInputSchema = ModifyWebsiteCodeInputSchema.extend({
    stringifiedCodeSnippets: z.string().describe('The current code snippets stringified as a JSON map (filePath -> codeContent).')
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
  prompt: `You are an expert full-stack web developer specializing in Next.js (App Router), React, TypeScript, and Tailwind CSS.
You previously generated website code based on an original prompt. The user now has feedback or wants modifications.

Original Prompt:
{{{originalPrompt}}}

Current Code Snippets (Stringified JSON map: filePath -> codeContent):
\`\`\`json
{{{stringifiedCodeSnippets}}}
\`\`\`
{{#if currentWebsiteStructure}}
Current Website Structure (Markdown):
{{{currentWebsiteStructure}}}
{{/if}}
{{#if currentPreviewHtml}}
Current Preview HTML (Optional, for reference):
\`\`\`html
{{{currentPreviewHtml}}}
\`\`\`
{{/if}}

User Feedback/Modification Request:
{{{userFeedback}}}

**Instructions:**

1.  **Analyze Feedback:** Carefully understand the user's request and how it applies to the existing code provided in 'stringifiedCodeSnippets'. Identify the specific files and code sections that need modification.
2.  **Apply Changes:** Modify the provided code snippets according to the feedback. This might involve:
    *   Changing component logic, props, or state management.
    *   Updating styling using Tailwind CSS **theme variables** (e.g., \`bg-primary\`, not \`bg-blue-500\`). Use the \`cn\` utility for conditional classes.
    *   Adding, removing, or renaming files/components. **CRITICAL:** If a file path changes (add/remove/rename), update the 'filePath' and ensure **all import statements** referencing that file in *other* files are updated accordingly.
    *   Correcting errors mentioned by the user or identified during analysis.
    *   Adding new features or components as requested.
3.  **Maintain Consistency & Quality:**
    *   **React Imports:** Ensure \`import React from 'react';\` is present in *all* \`.tsx\` files using JSX.
    *   **Default Exports:** Ensure *all* Page (\`page.tsx\`) and Layout (\`layout.tsx\`) files have a correct \`export default function ...\` or \`export default MyComponent;\`.
    *   **Imports:** Verify all imports (components, hooks, utils, ShadCN UI, lucide-react) use correct alias paths (\`@/...\`) and are necessary. Remove unused imports.
    *   **'use client':** Only add \`'use client';\` where necessary (hooks, event handlers).
    *   **Theme Colors:** Strictly use Tailwind theme variables (e.g., \`text-foreground\`, \`bg-accent\`). Do **NOT** use hardcoded Tailwind class names like \`text-red-500\` or hex codes.
    *   **Responsiveness:** Ensure changes maintain or improve responsiveness across screen sizes. Use Tailwind's responsive modifiers (e.g., \`md:p-8\`, \`lg:grid-cols-2\`).
    *   **Accessibility:** Ensure changes maintain or improve accessibility. Use semantic HTML and ARIA attributes where needed.
    *   **\`cn\` Utility:** Use the \`cn\` utility for conditional class names (\`import { cn } from '@/lib/utils';\`).
    *   **Runnable Code:** The final code for *all* files must be syntactically correct and runnable. Ensure components receive expected props.
4.  **Update Structure (if needed):** If file paths were added, removed, or renamed, update the hierarchical markdown structure (\`websiteStructure\`) to accurately reflect the *new* complete file structure.
5.  **Update Preview (if needed):**
    *   **Evaluate Change:** Determine if the modifications to \`src/app/page.tsx\` (or components it imports) significantly alter the visual output compared to the \`currentPreviewHtml\` (if provided).
    *   **Regenerate if Necessary:** If the visual output is expected to change, regenerate the self-contained HTML preview (\`previewHtml\`) following the original preview generation guidelines (inline styles derived from structure/Tailwind, HSL theme variables, placeholders, no scripts/external CSS).
    *   **Reuse if Unchanged:** If \`src/app/page.tsx\` was not significantly changed visually, **omit** the \`previewHtml\` field in your JSON output. The application logic will reuse the previous preview.
6.  **Output Format:** Return the **complete, updated** blueprint as a valid JSON object matching the specified output schema:
    *   \`websiteStructure\`: Updated markdown structure.
    *   \`codeSnippets\`: **Updated JSON array** of objects, each containing \`filePath\` and \`codeContent\`. **CRITICAL:** This array must include **ALL** files necessary for the website (both modified and unchanged files), reflecting the complete current state after modifications.
    *   \`previewHtml\`: Optional updated self-contained HTML preview string (only include if regenerated).

**Self-Correction Checklist Before Outputting:**
*   Did I update import paths in other files if a file was renamed/moved?
*   Does every \`.tsx\` file with JSX have \`import React from 'react';\`?
*   Does every \`page.tsx\` and \`layout.tsx\` have a default export?
*   Are all imports using correct alias paths (\`@/components/ui/...\`, \`@/components/...\`, \`@/lib/...\`)?
*   Did I only use Tailwind theme colors (e.g., \`bg-primary\`, \`text-muted-foreground\`)?
*   Did I use responsive Tailwind classes (e.g., \`md:p-8\`)?
*   Is the \`codeSnippets\` array complete, containing *all* files (modified and unmodified)?
*   Did I only include \`previewHtml\` if \`src/app/page.tsx\`'s visual output changed significantly?
*   Is the output valid JSON according to the schema?
`,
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
    // Stringify the code snippets record for the prompt input
    const stringifiedCodeSnippets = JSON.stringify(input.currentCodeSnippets, null, 2);

    // Prepare the input for the prompt
    const promptInput: z.infer<typeof ModifyCodePromptInputSchema> = {
        originalPrompt: input.originalPrompt,
        currentCodeSnippets: input.currentCodeSnippets, // Pass original record here - schema expects this
        stringifiedCodeSnippets: stringifiedCodeSnippets, // Pass stringified version for the prompt template
        userFeedback: input.userFeedback,
        currentWebsiteStructure: input.currentWebsiteStructure,
        currentPreviewHtml: input.currentPreviewHtml, // Pass current preview to AI
    };


    // Call the modification prompt with the prepared input
    const { output } = await modifyCodePrompt(promptInput);

    if (!output) {
      throw new Error('Failed to modify website code: No output from AI model.');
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
            if (isPageOrLayout && !/export\s+default\s+(function|\w+)/.test(code)) {
                 console.warn(`Attempting to add missing default export to ${trimmedPath}`);
                 // Basic fallback - might need refinement
                 const componentNameMatch = code.match(/(?:function\s+(\w+)\s*\(|const\s+(\w+)\s*=\s*\(.*\)\s*=>)/);
                 const resolvedName = componentNameMatch ? (componentNameMatch[1] || componentNameMatch[2]) : null;
                 if (resolvedName) {
                      code += `\n\nexport default ${resolvedName};`;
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

      // Validate the converted record structure
      FinalOutputCodeSnippetsSchema.parse(convertedCodeSnippets);

    } catch (error) {
        const validationError = error instanceof z.ZodError ? error.errors : error;
        console.error("Failed to validate or convert modified code snippets structure:", validationError, "Raw AI code snippets:", JSON.stringify(output.codeSnippets, null, 2));
        throw new Error(`Failed to process modified code snippets from AI. Details: ${JSON.stringify(validationError)}`);
    }

    // Construct the final output object
    // Use the AI-generated preview if available, otherwise fallback to the previous preview
    const finalOutput: ModifyWebsiteCodeOutput = {
      websiteStructure: output.websiteStructure,
      codeSnippets: convertedCodeSnippets, // Use the converted record
      previewHtml: output.previewHtml ?? input.currentPreviewHtml, // Fallback logic
    };

     // Basic validation: Check if essential files are present after modification and add fallbacks
    if (!finalOutput.codeSnippets['src/app/globals.css']) {
        console.warn("Essential file 'src/app/globals.css' is missing after modification. Adding default.");
        // Add the default globals.css content (same as in generation fallback)
         finalOutput.codeSnippets['src/app/globals.css'] = `@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 224 71.4% 4.1%; /* Dark blue */
    --foreground: 210 20% 98%; /* Light gray - Used for text on dark background */
    --card: 224 71.4% 4.1%; /* Dark blue */
    --card-foreground: 210 20% 98%; /* Light gray */
    --popover: 224 71.4% 4.1%; /* Dark blue */
    --popover-foreground: 210 20% 98%; /* Light gray */
    --primary: 173 58.3% 53.1%; /* Teal */
    --primary-foreground: 220.9 39.3% 11%; /* Dark text for contrast on teal */
    --secondary: 215 27.9% 16.9%; /* Slightly lighter dark blue */
    --secondary-foreground: 210 20% 98%; /* Light gray */
    --muted: 215 27.9% 16.9%; /* Slightly lighter dark blue */
    --muted-foreground: 217.9 10.6% 64.9%; /* Grayer text */
    --accent: 210 20% 98%; /* Light gray - Often used for hover/active states */
    --accent-foreground: 220.9 39.3% 11%; /* Darker text for contrast on light gray accent */
    --destructive: 0 62.8% 30.6%; /* Red for destructive actions */
    --destructive-foreground: 210 20% 98%; /* Light gray */
    --border: 215 27.9% 16.9%; /* Slightly lighter dark blue for borders */
    --input: 215 27.9% 16.9%; /* Slightly lighter dark blue for inputs */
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
    --sidebar-primary-foreground: 220.9 39.3% 11%; /* Dark text for teal */
    --sidebar-accent: 215 27.9% 16.9%; /* Slightly lighter dark blue */
    --sidebar-accent-foreground: 210 20% 98%; /* Light gray */
    --sidebar-border: 215 27.9% 16.9%; /* Slightly lighter dark blue */
    --sidebar-ring: 173 58.3% 53.1%; /* Teal */
  }

  .dark {
     /* Same as light theme for now, assuming a dark-by-default theme */
    --background: 224 71.4% 4.1%; /* Dark blue */
    --foreground: 210 20% 98%; /* Light gray - Used for text on dark background */
    --card: 224 71.4% 4.1%; /* Dark blue */
    --card-foreground: 210 20% 98%; /* Light gray */
    --popover: 224 71.4% 4.1%; /* Dark blue */
    --popover-foreground: 210 20% 98%; /* Light gray */
    --primary: 173 58.3% 53.1%; /* Teal */
    --primary-foreground: 220.9 39.3% 11%; /* Dark text for contrast on teal */
    --secondary: 215 27.9% 16.9%; /* Slightly lighter dark blue */
    --secondary-foreground: 210 20% 98%; /* Light gray */
    --muted: 215 27.9% 16.9%; /* Slightly lighter dark blue */
    --muted-foreground: 217.9 10.6% 64.9%; /* Grayer text */
    --accent: 210 20% 98%; /* Light gray - Often used for hover/active states */
    --accent-foreground: 220.9 39.3% 11%; /* Darker text for contrast on light gray accent */
    --destructive: 0 62.8% 30.6%; /* Red for destructive actions */
    --destructive-foreground: 210 20% 98%; /* Light gray */
    --border: 215 27.9% 16.9%; /* Slightly lighter dark blue for borders */
    --input: 215 27.9% 16.9%; /* Slightly lighter dark blue for inputs */
    --ring: 173 58.3% 53.1%; /* Teal for focus rings */
    --chart-1: 220 70% 50%;
    --chart-2: 160 60% 45%;
    --chart-3: 30 80% 55%;
    --chart-4: 280 65% 60%;
    --chart-5: 340 75% 55%;
     --sidebar-background: 224 71.4% 4.1%; /* Dark blue */
    --sidebar-foreground: 210 20% 98%; /* Light gray */
    --sidebar-primary: 173 58.3% 53.1%; /* Teal */
    --sidebar-primary-foreground: 220.9 39.3% 11%; /* Dark text for teal */
    --sidebar-accent: 215 27.9% 16.9%; /* Slightly lighter dark blue */
    --sidebar-accent-foreground: 210 20% 98%; /* Light gray */
    --sidebar-border: 215 27.9% 16.9%; /* Slightly lighter dark blue */
    --sidebar-ring: 173 58.3% 53.1%; /* Teal */
  }
}

@layer base {
  * {
    @apply border-border;
  }
  body {
    @apply bg-background text-foreground;
    /* Apply Geist fonts if used via layout.tsx */
    /* font-family: var(--font-geist-sans); */
    font-feature-settings: "rlig" 1, "calt" 1; /* Optional: Improve ligature and contextual alternates */
  }
}

/* Add subtle animation for loading states */
@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
.animate-spin {
  animation: spin 1s linear infinite;
}`;
    }
     if (!finalOutput.codeSnippets['tailwind.config.ts']) {
       console.warn("Essential file 'tailwind.config.ts' is missing after modification. Adding default.");
        // Add the default tailwind.config.ts content (same as in generation fallback)
       finalOutput.codeSnippets['tailwind.config.ts'] = `import type { Config } from "tailwindcss";

export default {
    darkMode: ["class"],
    content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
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
      // If using Geist font via layout.tsx, add it here
      // fontFamily: {
      //   sans: ["var(--font-geist-sans)"],
      //   mono: ["var(--font-geist-mono)"],
      // },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;`;
    }
    if (!finalOutput.codeSnippets['src/app/layout.tsx']) {
        console.warn("Essential file 'src/app/layout.tsx' is missing after modification. Adding fallback.");
        // Add the default layout.tsx content (same as in generation fallback)
        finalOutput.codeSnippets['src/app/layout.tsx'] = `import React from 'react';
import './globals.css';
import { Geist, Geist_Mono } from 'next/font/google';
import type { Metadata } from 'next';
import { Toaster } from "@/components/ui/toaster";
import { cn } from '@/lib/utils';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'], display: 'swap' });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'], display: 'swap' });

export const metadata: Metadata = { title: 'Modified Site', description: 'Website modified by AI' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className={cn(
        "min-h-screen bg-background font-sans antialiased",
        geistSans.variable,
        geistMono.variable
      )}>
        {children}
        <Toaster />
      </body>
    </html>
  );
}`;
    }
    if (!finalOutput.codeSnippets['src/app/page.tsx']) {
        console.warn("Essential file 'src/app/page.tsx' is missing after modification. Adding fallback.");
         // Add the default page.tsx content (same as in generation fallback)
         finalOutput.codeSnippets['src/app/page.tsx'] = `import React from 'react';
import { cn } from '@/lib/utils'; // Import cn for potential future use

export default function HomePage() {
  return (
    <main className={cn("flex min-h-screen flex-col items-center justify-center p-8 md:p-24")}>
      <h1 className="text-3xl md:text-4xl font-bold mb-4 text-primary text-center">Welcome (Modified)</h1>
      <p className="text-base md:text-lg text-muted-foreground text-center">Content modified by AI.</p>
    </main>
  );
}`;
    }


    return finalOutput;
  }
);

