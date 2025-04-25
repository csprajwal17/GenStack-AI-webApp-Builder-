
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


// --- Define Schemas Internally (Do Not Export) ---

// Define the schema for individual code snippets the AI *actually* outputs
// Do NOT export schema objects from 'use server' files
const AICodeSnippetSchema = z.object({
    filePath: z.string().min(1).describe("Full file path (e.g., 'src/app/page.tsx')"),
    codeContent: z.string().describe("Code content for the file")
}).describe("Represents a single file with its path and code content.");

// Define the schema the AI *actually* outputs - Use an array for code snippets
// Do NOT export schema objects from 'use server' files
const AIOutputSchema = z.object({
  websiteStructure: z.string().describe('A hierarchical structure of the website, including pages and components, using markdown lists.'),
  codeSnippets: z.array(AICodeSnippetSchema).describe('An array of objects, each containing a filePath and its corresponding codeContent. Must include all necessary files for a basic runnable Next.js app.'),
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
  // Use template literals for the prompt string, escaping internal backticks
  prompt: `You are an expert full-stack web developer specializing in Next.js (App Router), React, TypeScript, and Tailwind CSS.

You will generate a **complete and runnable** website blueprint, including file structure, code snippets, and a basic HTML preview, based on the user's prompt. The generated code MUST be functional within a standard Next.js project using the App Router and pre-configured ShadCN UI components.

**Core Requirements & Instructions:**

1.  **Analyze Prompt:** Carefully understand the user's requirements for the website functionality and content.
2.  **Design Structure:**
    *   Create a logical file structure for a Next.js App Router application (\`src/app/\`, \`src/components/\`, etc.).
    *   Include essential page files (e.g., \`src/app/page.tsx\`, \`src/app/about/page.tsx\`).
    *   **CRITICAL:** Include a root layout file: \`src/app/layout.tsx\`.
    *   If the structure involves subdirectories within \`src/app/\` (e.g., \`src/app/dashboard/\`), generate a \`layout.tsx\` for **each subdirectory** to ensure proper routing and component composition.
    *   Include component files under \`src/components/\` (e.g., \`src/components/Header.tsx\`, \`src/components/ui/button.tsx\` if needed, though ShadCN is pre-installed at '@/components/ui').
    *   Represent the structure as a hierarchical markdown list in \`websiteStructure\`. Ensure paths are accurate.
3.  **Generate Code Snippets:** Create syntactically correct and runnable code for *every* file identified in the structure.
    *   **Essential Files:**
        *   \`src/app/layout.tsx\`: Must contain a basic root layout importing \`globals.css\`, setting up HTML/body tags, and rendering \`{children}\`. Include necessary font imports (Geist Sans/Mono) and the Toaster component.
        *   \`src/app/page.tsx\`: The main entry point page component.
        *   Subdirectory \`layout.tsx\` files: Should define layouts specific to their routes, rendering \`{children}\`.
    *   **React & Next.js Best Practices:**
        *   Use TypeScript and functional components.
        *   **Import React:** Critically important - \`import React from 'react';\` MUST be included at the top of any \`.tsx\` file that uses JSX (e.g., contains HTML-like tags \`<div>\`).
        *   **Client Components:** Add \`'use client';\` at the top ONLY if the component uses React Hooks (useState, useEffect, useContext, etc.) or event handlers (onClick, onChange, etc.). Server Components are the default. Pages often need to be client components if they are interactive.
        *   **Props:** Define component props using TypeScript interfaces or types (e.g., \`interface MyComponentProps { ... }\`).
        *   **Default Exports:** All Page files (\`page.tsx\`) and Layout files (\`layout.tsx\`) MUST have a \`export default function ...\` or \`export default MyComponent;\`.
        *   **Component Imports:** Ensure any custom components used within pages or other components are correctly imported using alias paths (e.g., \`import Header from '@/components/Header';\`). Also import necessary ShadCN components (e.g., \`import { Button } from '@/components/ui/button';\`).
    *   **Styling & UI:**
        *   Use Tailwind CSS utility classes exclusively for styling.
        *   **Theme Colors:** Strictly use theme variables defined in 'globals.css' (e.g., \`bg-primary\`, \`text-accent-foreground\`, \`border\`). Do **NOT** use hardcoded color classes like \`text-red-500\` or hex codes.
        *   **ShadCN UI:** Utilize pre-installed ShadCN UI components (available via \`@/components/ui/...\`) where appropriate. Ensure correct import paths and usage.
        *   **Icons:** Use 'lucide-react' for icons (e.g., \`import { Home } from 'lucide-react';\`). Double-check that the icon name exists in the 'lucide-react' library.
    *   **Dependencies:** Assume only standard Next.js dependencies + React + Tailwind + clsx + tailwind-merge + lucide-react + ShadCN UI components + zod + genkit + file-saver + jszip are available. Do not import or use other libraries.
    *   **Runnable Code:** Prioritize generating code that is syntactically correct, imports all dependencies, and is **immediately runnable** within the described project setup. Avoid overly complex or placeholder logic where possible, implement the requested features simply.
4.  **Generate HTML Preview:** Create a **self-contained HTML preview** string (\`previewHtml\`) based **only** on the structure and styles of the main page component (\`src/app/page.tsx\`).
    *   Translate the React/JSX structure and Tailwind classes into basic HTML tags (\`div\`, \`p\`, \`h1\`, etc.) and **inline CSS styles**.
    *   Use HSL theme variables for colors (e.g., \`style="background-color: hsl(var(--primary)); color: hsl(var(--primary-foreground)); padding: 1rem;"\`).
    *   Keep it simple: basic layout representation. Use placeholder images (\`https://picsum.photos/width/height\`) if the component uses images.
    *   **Strictly No Scripts/External CSS:** Do not include \`<script>\` tags or \`<link>\` tags for external resources. The preview is intended for direct rendering in an iframe \`srcdoc\`.
5.  **Quality Check (Self-Correction):** Before finalizing the output:
    *   Does \`src/app/layout.tsx\` exist, import React, and have a default export?
    *   Does \`src/app/page.tsx\` exist, import React, have a default export, and import any custom components it uses (like \`Header\`)?
    *   Do all components using JSX have \`import React from 'react';\`?
    *   Do all pages/layouts have default exports?
    *   Are all import paths correct (using \`@/components/...\`, \`@/components/ui/...\`, \`lucide-react\`)?
    *   Are only theme colors used for styling?
    *   Is the code generally runnable?
6.  **Output Format:** Return the results as a valid JSON object matching the specified output schema:
    *   \`websiteStructure\`: Markdown string.
    *   \`codeSnippets\`: **JSON array** of objects, each with \`filePath\` (string) and \`codeContent\` (string). Ensure *all* necessary files are included.
    *   \`previewHtml\`: Optional HTML string.

User Prompt:
{{{prompt}}}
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

    // Convert array to record, applying minor corrections
    convertedCodeSnippets = parsedSnippets.reduce((acc, snippet) => {
        // Basic validation for filePath just in case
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
      console.error("Failed to validate or convert code snippets structure:", validationError, "Raw AI code snippets:", JSON.stringify(output.codeSnippets, null, 2));
      throw new Error(`Failed to process code snippets from AI. The structure might be invalid. Details: ${JSON.stringify(validationError)}`);
  }


  // Construct the final output object conforming to WebsiteBlueprintGenerationOutputSchema
  const finalOutput: WebsiteBlueprintGenerationOutput = {
    websiteStructure: output.websiteStructure,
    codeSnippets: convertedCodeSnippets, // Use the converted record
    previewHtml: output.previewHtml, // Include the preview HTML
  };

  // Basic validation: Check if essential files are present and add fallbacks if missing
  if (!finalOutput.codeSnippets['src/app/globals.css']) {
     console.warn("Essential file 'src/app/globals.css' is missing. Adding default.");
     finalOutput.codeSnippets['src/app/globals.css'] = `@tailwind base;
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
    --primary: 210 20% 98%;
    --primary-foreground: 220.9 39.3% 11%;
    --secondary: 215 27.9% 16.9%;
    --secondary-foreground: 210 20% 98%;
    --muted: 215 27.9% 16.9%;
    --muted-foreground: 217.9 10.6% 64.9%;
    --accent: 173 58.3% 53.1%; /* Teal */
    --accent-foreground: 220.9 39.3% 11%;
    --destructive: 0 62.8% 30.6%;
    --destructive-foreground: 210 20% 98%;
    --border: 215 27.9% 16.9%;
    --input: 215 27.9% 16.9%;
    --ring: 173 58.3% 53.1%; /* Teal */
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
    --primary: 210 20% 98%;
    --primary-foreground: 220.9 39.3% 11%;
    --secondary: 215 27.9% 16.9%;
    --secondary-foreground: 210 20% 98%;
    --muted: 215 27.9% 16.9%;
    --muted-foreground: 217.9 10.6% 64.9%;
    --accent: 173 58.3% 53.1%; /* Teal */
    --accent-foreground: 220.9 39.3% 11%;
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
  }
  if (!finalOutput.codeSnippets['tailwind.config.ts']) {
       console.warn("Essential file 'tailwind.config.ts' is missing. Adding default.");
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
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)'
      },
      keyframes: {
        'accordion-down': {
          from: {
            height: '0'
          },
          to: {
            height: 'var(--radix-accordion-content-height)'
          }
        },
        'accordion-up': {
          from: {
            height: 'var(--radix-accordion-content-height)'
          },
          to: {
            height: '0'
          }
        }
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out'
      }
    }
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;`;
  }
  if (!finalOutput.codeSnippets['src/app/layout.tsx']) {
     console.warn("Essential file 'src/app/layout.tsx' is missing in the generated blueprint. Adding fallback.");
     finalOutput.codeSnippets['src/app/layout.tsx'] = `import React from 'react';
import './globals.css';
import { Geist, Geist_Mono } from 'next/font/google';
import type { Metadata } from 'next';
import { Toaster } from "@/components/ui/toaster";
import { cn } from '@/lib/utils';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'], display: 'swap' });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'], display: 'swap' });

export const metadata: Metadata = { title: 'Generated Site', description: 'Website generated by AI' };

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
     console.warn("Essential file 'src/app/page.tsx' is missing in the generated blueprint. Adding fallback.");
     finalOutput.codeSnippets['src/app/page.tsx'] = `import React from 'react';

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-24">
      <h1 className="text-4xl font-bold mb-4 text-primary">Welcome</h1>
      <p className="text-lg text-muted-foreground">Content generated by AI. Start building!</p>
    </main>
  );
}`;
   }


  return finalOutput;
});

    
