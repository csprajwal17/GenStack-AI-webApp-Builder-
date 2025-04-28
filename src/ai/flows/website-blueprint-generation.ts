
'use server';
/**
 * @fileOverview Generates a website blueprint (HTML, CSS, JS) and a preview HTML based on a user prompt.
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
  prompt: z.string().describe('A detailed prompt describing the website to create, including desired pages/sections, features, and basic styling.'),
});

const AICodeSnippetSchema = z.object({
    filePath: z.string().min(1).describe("File path (e.g., 'index.html', 'style.css', 'script.js')"),
    codeContent: z.string().describe("Complete and runnable code content for the file")
}).describe("Represents a single file with its path and code content.");


const AIOutputSchema = z.object({
  websiteStructure: z.string().describe('A simple structure of the generated files (e.g., index.html, style.css, script.js) using markdown lists. Must accurately reflect the generated file paths in codeSnippets.'),
  codeSnippets: z.array(AICodeSnippetSchema).describe('An array of objects, each containing a `filePath` and its corresponding `codeContent`. CRITICAL: Must include **ALL** necessary files for a basic runnable website (index.html, style.css, script.js) based on the user prompt.'),
  previewHtml: z.string().optional().describe('A self-contained HTML string representing a visually accurate preview of the main HTML file (`index.html`), with styles from `style.css` embedded. Should not include external scripts or complex JS interactions.')
}).describe('The structured output expected from the AI model.');


const FinalOutputCodeSnippetsSchema = z.record(
    z.string().min(1).describe("File path (e.g., 'index.html')"),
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
  model: gemini15Flash, // Ensure this model is specified
  input: {
    schema: WebsiteBlueprintGenerationInputSchema,
  },
  output: {
    schema: AIOutputSchema,
    format: 'json',
  },
  prompt: `You are an expert web developer specializing in creating simple, clean websites using **HTML, CSS, and vanilla JavaScript**. Your task is to generate a **complete and runnable** website blueprint based **strictly** on the user's prompt.

**User Prompt:**
\`\`\`
{{{prompt}}}
\`\`\`

**Core Instructions & Requirements:**

1.  **Understand the Prompt:** Analyze the user's request thoroughly. Identify the required content sections, features (e.g., simple form, image display), and any mentioned styling preferences. **Generate ONLY what the prompt asks for.** Do not add extra pages or complex features not explicitly requested. Assume a single-page website unless multiple distinct pages are clearly requested.
2.  **Design File Structure:**
    *   Create a basic file structure:
        *   \`index.html\` (The main HTML file)
        *   \`style.css\` (For all CSS rules)
        *   \`script.js\` (For any JavaScript logic, keep it minimal unless interactivity is requested)
    *   Represent the generated structure as a simple markdown list in the \`websiteStructure\` output field (e.g., \`- index.html\n- style.css\n- script.js\`). Ensure paths match the \`codeSnippets\` filePaths.
3.  **Generate Code Snippets:** Create syntactically correct, **runnable**, and high-quality code for **each file** identified in the structure (\`index.html\`, \`style.css\`, \`script.js\`).
    *   **HTML (\`index.html\`):**
        *   Use semantic HTML5 tags (e.g., \`<header>\`, \`<nav>\`, \`<main>\`, \`<section>\`, \`<footer>\`).
        *   Include a \`<head>\` section with a \`<title>\`, \`<meta charset="UTF-8">\`, \`<meta name="viewport" content="width=device-width, initial-scale=1.0">\`, and a link to the stylesheet: \`<link rel="stylesheet" href="style.css">\`.
        *   Include a \`<script src="script.js" defer></script>\` tag at the end of the \`<body>\` if JavaScript is generated.
        *   Structure the content according to the user's prompt. Use appropriate tags for headings, paragraphs, lists, images, etc.
        *   Use meaningful class names for elements that need styling or JS interaction.
        *   Include basic accessibility considerations (e.g., \`alt\` attributes for images).
    *   **CSS (\`style.css\`):**
        *   Write clean, well-formatted CSS rules.
        *   Style elements using the class names defined in \`index.html\`.
        *   Implement basic layout (e.g., using Flexbox or Grid).
        *   Apply styling based on the prompt (colors, fonts, spacing). Use standard CSS properties.
        *   Include basic responsive design using media queries (e.g., \`@media (max-width: 768px) { ... }\`) to ensure usability on different screen sizes. Generate responsive styles by default.
    *   **JavaScript (\`script.js\`):**
        *   Only generate JavaScript if the prompt explicitly requires interactivity (e.g., form validation, button clicks causing actions, simple animations).
        *   Keep the JavaScript simple and focused on the requested features.
        *   Use modern JavaScript (ES6+).
        *   Add comments to explain the logic if it's not trivial.
        *   Select DOM elements using methods like \`document.querySelector\` or \`document.getElementById\`.
        *   Add event listeners appropriately (\`element.addEventListener('click', ...)\`).
    *   **Runnable Code:** Prioritize generating code that is **immediately runnable** by opening the \`index.html\` file in a browser. Implement requested features simply and correctly.
4.  **Generate HTML Preview:** Create a **visually accurate, self-contained HTML preview** string (\`previewHtml\`) based **only** on the content of \`index.html\` with the styles from \`style.css\` applied correctly.
    *   The preview HTML should contain the full content of the generated \`index.html\`'s \`<body>\`.
    *   **CRITICAL:** Inject the **entire content** of the generated \`style.css\` file into a **single \`<style>\` tag** within the \`<head>\` of the preview HTML.
    *   **CRITICAL:** Ensure the preview HTML **does NOT contain** any \`<link rel="stylesheet" href="style.css">\` tag.
    *   **CRITICAL:** Ensure the preview HTML **does NOT contain** any \`<script src="script.js">\` tag. The preview must render correctly without external JavaScript.
    *   If images are used, use placeholder URLs like \`https://picsum.photos/width/height\`. The preview should focus on the static HTML structure and CSS styling.
5.  **Self-Correction Checklist Before Outputting:**
    *   Does the generated code **directly address** the user's prompt requirements?
    *   Are **all three essential files** (\`index.html\`, \`style.css\`, \`script.js\` - even if empty) included in \`codeSnippets\`?
    *   Is the HTML valid and semantic? Does it link correctly to \`style.css\` and \`script.js\` (if applicable)?
    *   Is the CSS clean and does it target the HTML correctly? Does it include basic responsiveness?
    *   Is the JavaScript functional (if generated) and minimal?
    *   Is the code likely runnable by opening \`index.html\`?
    *   Does \`websiteStructure\` accurately list the generated files?
    *   Is the \`previewHtml\` **self-contained**? Does it include the **full** \`style.css\` content within an inline \`<style>\` tag in the \`<head>\`? Are the external \`<link>\` and \`<script>\` tags **removed** from the preview? Does the preview accurately represent the visual appearance of index.html with styles applied?
    *   Is the output valid JSON according to the schema?
6.  **Output Format:** Return the results as a valid JSON object matching the specified output schema:
    *   \`websiteStructure\`: Markdown string.
    *   \`codeSnippets\`: JSON array of objects (\`filePath\`, \`codeContent\`). Must include \`index.html\`, \`style.css\`, and \`script.js\`.
    *   \`previewHtml\`: Optional HTML string with inline styles.

**Example Snippet Generation (Illustrative):**
If prompt asks for a simple page with a heading:
\`\`\`json
[
  {
    "filePath": "index.html",
    "codeContent": "<!DOCTYPE html>\\n<html lang='en'>\\n<head>\\n  <meta charset='UTF-8'>\\n  <meta name='viewport' content='width=device-width, initial-scale=1.0'>\\n  <title>My Site</title>\\n  <link rel='stylesheet' href='style.css'>\\n</head>\\n<body>\\n  <h1 class='main-heading'>Welcome</h1>\\n  <script src='script.js' defer></script>\\n</body>\\n</html>"
  },
  {
    "filePath": "style.css",
    "codeContent": ".main-heading {\\n  color: blue;\\n  text-align: center;\\n}"
  },
  {
    "filePath": "script.js",
    "codeContent": "// No JS needed for this simple example"
  }
]
\`\`\`
**Example previewHtml (Illustrative, matching above snippets):**
\`\`\`html
<!DOCTYPE html>
<html lang='en'>
<head>
  <meta charset='UTF-8'>
  <meta name='viewport' content='width=device-width, initial-scale=1.0'>
  <title>My Site - Preview</title>
  <style>
    .main-heading {
      color: blue;
      text-align: center;
    }
  </style>
</head>
<body>
  <h1 class='main-heading'>Welcome</h1>
</body>
</html>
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

   // Validate the raw AI output structure before proceeding
  try {
    AIOutputSchema.parse(output);
  } catch (error) {
    const validationError = error instanceof z.ZodError ? error.errors : error;
    console.error("Raw AI output failed validation:", validationError, "Raw AI Output:", JSON.stringify(output, null, 2));
    throw new Error(`AI output structure is invalid. Details: ${JSON.stringify(validationError)}`);
  }

  // Convert the AI's code snippet array output to the record format expected by the application
  let convertedCodeSnippets: FinalOutputCodeSnippets = {};
  try {
    // Validate the array structure first
    const parsedSnippets = z.array(AICodeSnippetSchema).parse(output.codeSnippets);

    // Convert array to record
    convertedCodeSnippets = parsedSnippets.reduce((acc, snippet) => {
        if (snippet.filePath && typeof snippet.filePath === 'string' && snippet.filePath.trim() !== '') {
            const trimmedPath = snippet.filePath.trim();
            let code = snippet.codeContent ?? '';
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
          if (!output.websiteStructure || !output.websiteStructure.includes(filePath)) {
             console.warn(`Adding '${filePath}' to websiteStructure fallback.`);
             // Very basic addition
             output.websiteStructure = (output.websiteStructure || '') + `\n- ${filePath}`;
          }
      }
  };

  // Default index.html content
  const defaultIndexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Generated Site</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <h1>Welcome</h1>
    <p>This website was generated based on your prompt.</p>
    <!-- Add more content here -->
    <script src="script.js" defer></script>
</body>
</html>`;
  ensureFileExists('index.html', defaultIndexHtml);

  // Default style.css content
  const defaultStyleCss = `/* Basic Reset */
* {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

body {
    font-family: sans-serif;
    line-height: 1.6;
    padding: 20px;
    background-color: #f4f4f4; /* Light gray background */
    color: #333; /* Dark gray text */
}

h1 {
    color: #0056b3; /* Blue heading */
    margin-bottom: 15px;
}

p {
    margin-bottom: 10px;
}

/* Responsive */
@media (max-width: 768px) {
    body {
        padding: 10px;
    }
    h1 {
        font-size: 1.8em;
    }
}`;
  ensureFileExists('style.css', defaultStyleCss);

  // Default script.js content
  const defaultScriptJs = `// Add any necessary JavaScript logic here.
console.log("Website script loaded.");

// Example: Add interactivity if requested in prompt
// const button = document.querySelector('#myButton');
// if (button) {
//     button.addEventListener('click', () => {
//         alert('Button clicked!');
//     });
// }`;
  ensureFileExists('script.js', defaultScriptJs);
  // --- End Fallback Generation ---

  // --- Generate or Refine Preview HTML ---
  let finalPreviewHtml = output.previewHtml; // Start with AI's preview if provided

  // If AI provided a preview, use it but perform basic validation/cleaning
  if (finalPreviewHtml) {
      console.log("Using previewHtml provided by AI. Performing validation...");
      // Ensure it's a full HTML document
      if (!finalPreviewHtml.toLowerCase().includes('<html')) {
          console.warn("AI previewHtml missing <html> tag. Wrapping.");
          finalPreviewHtml = `<!DOCTYPE html><html><head><title>Preview</title></head><body>${finalPreviewHtml}</body></html>`;
      }
      // Attempt to remove external links and scripts if AI missed them
      finalPreviewHtml = finalPreviewHtml.replace(/<link\s+rel=["']stylesheet["'][^>]*>/gi, '');
      finalPreviewHtml = finalPreviewHtml.replace(/<script\s+src=["'][^"']+["'][^>]*><\/script>/gi, '');
      // Ensure CSS is within a style tag (this is harder to reliably fix if AI failed)
      if (!finalPreviewHtml.toLowerCase().includes('<style>')) {
           console.warn("AI previewHtml might be missing embedded <style> tag. Trying fallback generation.");
           finalPreviewHtml = undefined; // Force fallback generation
      }
  }

  // Fallback Generation: If AI didn't provide a preview OR if cleaning indicated issues:
  if (!finalPreviewHtml && convertedCodeSnippets['index.html']) {
      console.warn("Generating fallback preview from generated files.");
      const htmlContent = convertedCodeSnippets['index.html'];
      const cssContent = convertedCodeSnippets['style.css'] || ''; // Use empty string if CSS is missing

      // More robust approach: Create a new HTML structure for the preview
      const titleMatch = htmlContent.match(/<title>(.*?)<\/title>/i);
      const previewTitle = titleMatch ? titleMatch[1] + " - Preview" : "Website Preview";

      const bodyMatch = htmlContent.match(/<body[^>]*>([\s\S]*)<\/body>/i);
      const bodyContent = bodyMatch ? bodyMatch[1] : htmlContent; // Fallback to full HTML if body tag not found

      finalPreviewHtml = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${previewTitle}</title>
    <style>
/* Embedded styles from style.css */
${cssContent}
    </style>
</head>
<body>
    ${bodyContent}
</body>
</html>`;
       console.log("Fallback preview generated successfully.");

  } else if (!finalPreviewHtml) { // If AI didn't provide and index.html is missing
      console.error("Could not generate preview: index.html content is missing.");
      finalPreviewHtml = "<!DOCTYPE html><html><head><title>Preview Error</title></head><body><p>Error: Preview could not be generated because index.html is missing.</p></body></html>"; // Error preview
  }
  // --- End Preview HTML Generation ---


  // Construct the final output object conforming to WebsiteBlueprintGenerationOutputSchema
  const finalOutput: WebsiteBlueprintGenerationOutput = {
    websiteStructure: output.websiteStructure,
    codeSnippets: convertedCodeSnippets, // Use the converted record with fallbacks
    previewHtml: finalPreviewHtml, // Use the generated or refined preview HTML
  };

  return finalOutput;
});
