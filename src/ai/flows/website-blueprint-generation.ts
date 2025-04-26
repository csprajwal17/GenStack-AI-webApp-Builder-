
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

// --- Define Schemas Internally (Do Not Export) ---

const WebsiteBlueprintGenerationInputSchema = z.object({
  prompt: z.string().describe('A detailed prompt describing the website to create, including desired pages, features, and basic styling.'),
});

const AICodeSnippetSchema = z.object({
    filePath: z.string().min(1).describe("Full file path (e.g., 'src/app/page.tsx')"),
    codeContent: z.string().describe("Complete and runnable code content for the file")
}).describe("Represents a single file with its path and code content.");


const AIOutputSchema = z.object({
  websiteStructure: z.string().describe('A hierarchical structure of the website, including pages and components, using markdown lists. Must accurately reflect the generated file paths in codeSnippets.'),
  codeSnippets: z.array(AICodeSnippetSchema).describe('An array of objects, each containing a `filePath` and its corresponding `codeContent`. CRITICAL: Must include **ALL** necessary files for a runnable Next.js app (layout, page, globals.css, tailwind.config.ts, any generated components) based on the user prompt.'),
  previewHtml: z.string().optional().describe('A self-contained HTML string representing a preview of the main page (`src/app/page.tsx`), including basic inline styles derived from the component structure and Tailwind classes. Should not include external scripts or complex JS.')
}).describe('The structured output expected from the AI model.');


const FinalOutputCodeSnippetsSchema = z.record(
    z.string().min(1).describe("File path (e.g., 'src/app/page.tsx')"),
    z.string().describe("Code content for the file")
).describe('A map of file names (keys) to code snippets (values) for the website.');


const WebsiteBlueprintGenerationOutputSchema = z.object({
    websiteStructure: z.string(),
    codeSnippets: FinalOutputCodeSnippetsSchema,
    previewHtml: z.string().optional(),
});

// --- Export Types Only ---
export type WebsiteBlueprintGenerationInput = z.infer<typeof WebsiteBlueprintGenerationInputSchema>;
export type FinalOutputCodeSnippets = z.infer<typeof FinalOutputCodeSnippetsSchema>;
export type WebsiteBlueprintGenerationOutput = z.infer<typeof WebsiteBlueprintGenerationOutputSchema>;


// --- Wrapper Function ---
export async function websiteBlueprintGeneration(
  input: WebsiteBlueprintGenerationInput
): Promise<WebsiteBlueprintGenerationOutput> {
  return websiteBlueprintGenerationFlow(input);
}


// --- Genkit Prompt Definition ---
const prompt = ai.definePrompt({
  name: 'websiteBlueprintGenerationPrompt',
  model: gemini15Flash,
  input: {
    schema: WebsiteBlueprintGenerationInputSchema,
  },
  output: {
    schema: AIOutputSchema,
    format: 'json',
  },
  prompt: `You are an expert full-stack web developer specializing in Next.js (App Router), React, TypeScript, and Tailwind CSS. Your task is to generate a **complete and runnable** website blueprint based **strictly** on the user's prompt.

**User Prompt:**
\`\`\`
{{{prompt}}}
\`\`\`

**Core Instructions & Requirements:**

1.  **Understand the Prompt:** Analyze the user's request thoroughly. Identify the required pages (e.g., home, about, contact), components (e.g., header, footer, product card), features (e.g., simple form, image gallery), and any mentioned styling preferences. **Generate ONLY what the prompt asks for.** Do not add extra pages or features not explicitly requested.
2.  **Design File Structure:**
    *   Create a logical file structure for a Next.js App Router application within the \`src/\` directory (\`src/app/\`, \`src/components/\`, \`src/lib/\`).
    *   **Essential Files:** Always include:
        *   \`src/app/layout.tsx\` (root layout)
        *   \`src/app/page.tsx\` (home page)
        *   \`src/app/globals.css\` (Tailwind setup)
        *   \`tailwind.config.ts\` (Tailwind config)
        *   \`src/lib/utils.ts\` (for the \`cn\` utility)
    *   Create page files (\`page.tsx\`) within \`src/app/\` for each requested page (e.g., \`src/app/about/page.tsx\`).
    *   Create layout files (\`layout.tsx\`) for the root (\`src/app/layout.tsx\`) and for any subdirectories created within \`src/app/\` (e.g., \`src/app/dashboard/layout.tsx\`) if the prompt implies nested layouts or shared elements within a section.
    *   Place reusable components under \`src/components/\` (e.g., \`src/components/Header.tsx\`).
    *   Use ShadCN UI components from \`@/components/ui/...\` when appropriate (e.g., Button, Card).
    *   Represent the *exact* generated structure as a hierarchical markdown list in the \`websiteStructure\` output field. Ensure paths match the \`codeSnippets\` filePaths.
3.  **Generate Code Snippets:** Create syntactically correct, **runnable**, and high-quality code for **every single file** identified in the structure.
    *   **Framework:** Use Next.js App Router, React functional components, and TypeScript.
    *   **React Imports:** **Critically important:** \`import React from 'react';\` MUST be included at the top of any \`.tsx\` file that uses JSX (e.g., contains HTML-like tags like \`<div>\`).
    *   **Default Exports:** All Page (\`page.tsx\`) and Layout (\`layout.tsx\`) files MUST have a correct default export (e.g., \`export default function MyPage() { ... }\`).
    *   **'use client':** Add \`'use client';\` ONLY if the component **requires** client-side interactivity (e.g., uses React Hooks like \`useState\`, \`useEffect\`, or event handlers like \`onClick\`). Server Components are the default. Be conservative with client components.
    *   **Imports:** Ensure all imports (custom components, ShadCN UI, hooks, utils, \`lucide-react\`) use the correct alias paths (\`@/components/...\`, \`@/lib/...\`, etc.) and are necessary. Remove unused imports.
    *   **Styling:**
        *   Use **Tailwind CSS utility classes exclusively**.
        *   **Theme Colors:** Strictly use theme variables from \`globals.css\` (e.g., \`bg-primary\`, \`text-accent-foreground\`, \`border-border\`). **DO NOT** use hardcoded color classes (\`text-red-500\`) or hex codes (\`#FF0000\`).
        *   **Responsiveness:** Use Tailwind's responsive modifiers (e.g., \`md:p-8\`, \`lg:grid-cols-2\`) to ensure layouts adapt to different screen sizes. Generate responsive code by default.
        *   **ShadCN UI:** Utilize pre-installed ShadCN UI components correctly, importing them from \`@/components/ui/...\`.
    *   **Icons:** Use \`lucide-react\` icons. Double-check icon names exist in the library (e.g., \`import { Home } from 'lucide-react';\`).
    *   **Accessibility (a11y):** Include basic accessibility considerations like ARIA attributes (\`aria-label\`, \`role\`) where appropriate, especially for interactive elements like buttons and inputs. Use semantic HTML tags.
    *   **\`cn\` Utility:** Use the \`cn\` utility from \`@/lib/utils\` for conditional or combined class names. (\`import { cn } from '@/lib/utils';\`)
    *   **Runnable Code:** Prioritize generating code that is **immediately runnable** and reflects the user's prompt accurately. Avoid complex logic placeholders; implement requested features simply and correctly. Ensure components receive necessary props.
4.  **Generate HTML Preview:** Create a **self-contained HTML preview** string (\`previewHtml\`) based **only** on the structure and styles of the main page component (\`src/app/page.tsx\`).
    *   Translate the React/JSX structure and Tailwind classes into basic HTML tags (\`div\`, \`p\`, \`h1\`, etc.) and **inline CSS styles**.
    *   Use HSL theme variables for colors (e.g., \`style="background-color: hsl(var(--primary)); color: hsl(var(--primary-foreground)); padding: 1rem;"\`).
    *   Keep it simple: basic layout representation. Use placeholder images (\`https://picsum.photos/width/height\`) if the component uses images.
    *   **Strictly No Scripts/External CSS:** Do not include \`<script>\` tags or \`<link>\` tags for external resources.
5.  **Self-Correction Checklist Before Outputting:**
    *   Does the generated structure and code **directly address** the user's prompt requirements?
    *   Are **all necessary files** included in \`codeSnippets\` (layout, page, globals.css, tailwind.config.ts, utils.ts, components)?
    *   Does every \`.tsx\` file with JSX have \`import React from 'react';\`?
    *   Do all \`page.tsx\` and \`layout.tsx\` files have a default export?
    *   Are all import paths correct (using \`@/...\`)?
    *   Are only theme colors used for styling (e.g., \`bg-primary\`)? No hardcoded colors?
    *   Is Tailwind's responsive design used (e.g., \`md:text-lg\`)?
    *   Is the \`cn\` utility imported and used where necessary?
    *   Is the code syntactically correct and likely runnable?
    *   Does \`websiteStructure\` accurately reflect the generated \`codeSnippets\` file paths?
    *   Is the output valid JSON according to the schema?
6.  **Output Format:** Return the results as a valid JSON object matching the specified output schema:
    *   \`websiteStructure\`: Markdown string.
    *   \`codeSnippets\`: **JSON array** of objects, each with \`filePath\` (string) and \`codeContent\` (string). Must be complete.
    *   \`previewHtml\`: Optional HTML string.

**Example Snippet Generation (Illustrative):**
If prompt asks for a button, generate:
\`\`\`json
{
  "filePath": "src/app/page.tsx",
  "codeContent": "import React from 'react';\\nimport { Button } from '@/components/ui/button';\\n\\nexport default function HomePage() {\\n  return (\\n    <main className='flex min-h-screen flex-col items-center justify-center p-4'>\\n      <Button>Click Me</Button>\\n    </main>\\n  );\\n}"
}
\`\`\`
`,
});


// Define the flow
const websiteBlueprintGenerationFlow = ai.defineFlow<
  typeof WebsiteBlueprintGenerationInputSchema,
  typeof WebsiteBlueprintGenerationOutputSchema
>({
  name: 'websiteBlueprintGenerationFlow',
  inputSchema: WebsiteBlueprintGenerationInputSchema,
  outputSchema: WebsiteBlueprintGenerationOutputSchema,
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
                 // Basic fallback - might need refinement based on actual component structure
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

    // Validate the converted record structure
    FinalOutputCodeSnippetsSchema.parse(convertedCodeSnippets);

  } catch (error) {
      const validationError = error instanceof z.ZodError ? error.errors : error;
      console.error("Failed to validate or convert code snippets structure:", validationError, "Raw AI code snippets:", JSON.stringify(output.codeSnippets, null, 2));
      throw new Error(`Failed to process code snippets from AI. The structure might be invalid. Details: ${JSON.stringify(validationError)}`);
  }


  // --- Fallback Generation for Essential Files ---
  const ensureFileExists = (filePath: string, defaultContent: string) => {
      if (!convertedCodeSnippets[filePath]) {
          console.warn(`Essential file '${filePath}' is missing. Adding default.`);
          convertedCodeSnippets[filePath] = defaultContent;

          // Also add to structure if missing there too
          if (!output.websiteStructure.includes(filePath)) {
             console.warn(`Adding '${filePath}' to websiteStructure fallback.`);
             // Very basic addition, might not preserve hierarchy perfectly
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

export const metadata: Metadata = { title: 'Generated Site', description: 'Website generated by AI' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={\`dark \${GeistSans.variable} \${GeistMono.variable}\`} suppressHydrationWarning>
      <body className={cn(
        "min-h-screen bg-background font-sans antialiased",
        // These might be redundant if set on html tag, but kept for clarity
        // GeistSans.variable,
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
import { Button } from '@/components/ui/button'; // Example import

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 md:p-24">
      <h1 className="text-3xl md:text-4xl font-bold mb-4 text-primary text-center">Welcome</h1>
      <p className="text-base md:text-lg text-muted-foreground text-center mb-6">
        This website was generated based on your prompt.
      </p>
      <Button>Example Button</Button>
    </main>
  );
}`;
  ensureFileExists('src/app/page.tsx', defaultPageTsx);
  // --- End Fallback Generation ---

  // Construct the final output object conforming to WebsiteBlueprintGenerationOutputSchema
  const finalOutput: WebsiteBlueprintGenerationOutput = {
    websiteStructure: output.websiteStructure,
    codeSnippets: convertedCodeSnippets, // Use the converted record with fallbacks
    previewHtml: output.previewHtml, // Include the preview HTML
  };

  return finalOutput;
});
