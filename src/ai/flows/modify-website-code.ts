
'use server';
/**
 * @fileOverview Modifies existing website code (HTML, CSS, JS) based on user feedback.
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
).describe('A map of file names to code snippets. Should include index.html, style.css, script.js.');

const ModifyWebsiteCodeInputSchema = z.object({
  originalPrompt: z.string().describe('The original prompt used to generate the website.'),
  currentCodeSnippets: FinalOutputCodeSnippetsSchema.describe('The current set of code snippets as a map/record (file path -> code content). This represents the **entire current state** of the codebase (index.html, style.css, script.js).'),
  userFeedback: z.string().describe('The user\'s specific feedback or request for changes (e.g., errors to fix, features to add, style changes).'),
  currentWebsiteStructure: z.string().optional().describe('The current website structure markdown (optional, for context).'),
  currentPreviewHtml: z.string().optional().describe('The current HTML preview (optional, for context).'),
});


const AICodeSnippetSchema = z.object({
    filePath: z.string().min(1).describe("Full file path (e.g., 'index.html', 'style.css', 'script.js')"),
    codeContent: z.string().describe("Complete and runnable code content for the file")
}).describe("Represents a single file with its path and code content.");


const AIOutputSchema = z.object({
  websiteStructure: z.string().describe('Updated markdown structure reflecting any file path changes (e.g., if a new JS file was added). Should match the file paths in the returned codeSnippets.'),
  codeSnippets: z.array(AICodeSnippetSchema).describe('**COMPLETE and updated** JSON array of *all* website files (index.html, style.css, script.js, and any new files), including unchanged ones, reflecting the modifications. CRITICAL: Return ALL files from the input `currentCodeSnippets` map, modified or not.'),
  previewHtml: z.string().optional().describe('Updated, self-contained HTML preview string for `index.html` **only if** its visual output is expected to change significantly due to the modifications. If updated, CSS from the *updated* `style.css` MUST be embedded within an inline `<style>` tag, and external `<link>`/`<script>` tags must be removed.'),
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
    stringifiedCodeSnippets: z.string().describe('The current code snippets stringified as a JSON map (filePath -> codeContent). This represents the entire current codebase (index.html, style.css, script.js).')
});


// --- Genkit Prompt Definition ---
const modifyCodePrompt = ai.definePrompt({
  name: 'modifyWebsiteCodePrompt',
  model: gemini15Flash, // Ensure model is specified
  input: {
    schema: ModifyCodePromptInputSchema,
  },
  output: {
    schema: AIOutputSchema,
    format: 'json',
  },
  prompt: `You are an expert web developer specializing in **HTML, CSS, and vanilla JavaScript**.
You previously generated website code (index.html, style.css, script.js) based on an original prompt. The user now has feedback or wants modifications to the **existing code provided**.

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

1.  **Analyze Feedback:** Carefully understand the user's request and how it applies to the **existing code provided** in \`stringifiedCodeSnippets\` (index.html, style.css, script.js). Identify the specific files and code sections that need modification based **only** on the feedback.
2.  **Apply Changes:** Modify the necessary code snippets according to the feedback. This might involve:
    *   Changing HTML structure or content in \`index.html\`.
    *   Updating CSS rules in \`style.css\` (e.g., changing colors, layout, fonts). Use standard CSS properties. Add/modify responsive rules using media queries if needed.
    *   Updating JavaScript logic in \`script.js\` (e.g., fixing bugs, adding event listeners, modifying DOM manipulation).
    *   Adding new files (e.g., another JS file, an image - represent image addition in HTML) **only if explicitly requested**. If a new JS file is added, ensure it's linked correctly in \`index.html\`.
    *   Correcting errors mentioned by the user or identified during analysis.
    *   Adding new features **only if requested**.
3.  **Maintain Consistency & Quality:**
    *   **HTML:** Ensure HTML is valid and semantic. Update links (\`href\`, \`src\`) if file paths change (though typically paths won't change much here).
    *   **CSS:** Ensure CSS is well-formatted and correctly targets HTML elements. Maintain responsiveness.
    *   **JavaScript:** Ensure JS is functional and uses modern practices. Ensure it correctly selects elements and adds listeners.
    *   **Runnable Code:** The final code for *all* files (index.html, style.css, script.js) must be syntactically correct and runnable by opening \`index.html\` in a browser.
4.  **Update Structure (if needed):** If file paths were added (e.g., a new JS file), update the simple markdown structure (\`websiteStructure\`) to accurately reflect the *new* complete file structure. Otherwise, return the original structure or omit if not provided initially.
5.  **Update Preview (if needed):**
    *   Evaluate if modifications to \`index.html\` or \`style.css\` **significantly alter the visual output**.
    *   If yes, regenerate the **visually accurate, self-contained HTML preview** (\`previewHtml\`) following these guidelines **strictly**:
        *   Take the **full updated \`index.html\` code**.
        *   Embed the **full updated \`style.css\` code** within a single inline \`<style>\` tag in the \`<head>\` of the preview HTML.
        *   **CRITICAL:** Ensure the preview HTML **does NOT contain** any \`<link rel="stylesheet" href="style.css">\` tag.
        *   **CRITICAL:** Ensure the preview HTML **does NOT contain** any \`<script src="script.js">\` tag. The preview must render correctly without external JavaScript.
        *   Use placeholder images (\`https://picsum.photos/width/height\`).
    *   If no significant visual change, **omit** the \`previewHtml\` field in your JSON output.
6.  **Output Format:** Return the **complete, updated** blueprint as a valid JSON object matching the specified output schema:
    *   \`websiteStructure\`: Updated markdown structure (only if file paths changed).
    *   \`codeSnippets\`: **JSON array** of objects (\`filePath\`, \`codeContent\`). **CRITICAL:** This array MUST contain **ALL** files from the input \`stringifiedCodeSnippets\` (usually index.html, style.css, script.js), including both modified and **unchanged** files, reflecting the complete codebase state after modifications. Do **NOT** omit unchanged files.
    *   \`previewHtml\`: Optional updated self-contained HTML preview string (only include if regenerated due to significant visual changes, following the strict guidelines above).

**Self-Correction Checklist Before Outputting:**
*   Did I modify the correct files (HTML, CSS, JS) based *only* on the feedback?
*   Is the HTML valid and semantic? Are CSS/JS links correct?
*   Is the CSS correct and responsive?
*   Is the JS correct and functional (if modified/added)?
*   Is the \`codeSnippets\` array **complete**, containing *all* original files (index.html, style.css, script.js), modified or unmodified?
*   If \`previewHtml\` is included: Is it self-contained? Does it include the **full updated** CSS in an inline \`<style>\` tag? Are external \`<link>\` and \`<script>\` tags **removed**? Does it accurately represent the visuals?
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
        currentPreviewHtml: input.currentPreviewHtml, // Pass current preview for context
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

        // CRITICAL CHECK: Ensure all original essential files are present in the output from the AI
        const essentialFiles = ['index.html', 'style.css', 'script.js'];
        const inputFilePaths = Object.keys(input.currentCodeSnippets);
        const outputFilePaths = Object.keys(convertedCodeSnippets);

        // Check essential files + any other files that were in the input
        const requiredFiles = Array.from(new Set([...essentialFiles, ...inputFilePaths]));
        const missingFiles = requiredFiles.filter(path => !outputFilePaths.includes(path));


        if (missingFiles.length > 0) {
            console.warn(`AI response is missing ${missingFiles.length} original files: ${missingFiles.join(', ')}. Re-adding them from input.`);
            // Add back missing files from the original input to prevent data loss
            missingFiles.forEach(path => {
                // Only add back if it was actually in the input, otherwise it might be a new file we don't want
                if (input.currentCodeSnippets[path] !== undefined) {
                    convertedCodeSnippets[path] = input.currentCodeSnippets[path];
                } else {
                    console.warn(`Tried to re-add missing file '${path}' but it wasn't in the original input.`);
                }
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
             if (!output.websiteStructure || !output.websiteStructure.includes(filePath)) {
                console.warn(`Adding '${filePath}' to websiteStructure fallback.`);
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
    <title>Modified Site</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <h1>Welcome (Modified)</h1>
    <p>This website was modified by AI.</p>
    <script src="script.js" defer></script>
</body>
</html>`;
    ensureFileExists('index.html', defaultIndexHtml);

    // Default style.css content
    const defaultStyleCss = `/* Basic Reset */
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: sans-serif; line-height: 1.6; padding: 20px; background-color: #f0f0f0; color: #222; }
h1 { color: #004499; margin-bottom: 15px; }
/* Add more modified styles here */
`;
    ensureFileExists('style.css', defaultStyleCss);

    // Default script.js content
    const defaultScriptJs = `// Modified JavaScript
console.log("Website script (modified) loaded.");
`;
    ensureFileExists('script.js', defaultScriptJs);
    // --- End Fallback Generation ---

    // --- Generate or Refine Preview HTML ---
    let finalPreviewHtml = output.previewHtml; // Start with AI's potential preview

    // If AI provided a preview, use it but perform validation/cleaning
    if (finalPreviewHtml) {
        console.log("Using modified previewHtml provided by AI. Performing validation...");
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
        } else if (finalPreviewHtml === input.currentPreviewHtml) {
            // If the AI returned the *exact same* preview as the input, it likely didn't regenerate it when needed.
            console.warn("AI returned the same previewHtml as input. Forcing fallback generation as a precaution.");
            finalPreviewHtml = undefined; // Force fallback generation
        }
    }


    // Fallback Generation: If AI didn't provide one, or cleaning indicated issues, OR if index/css exists.
    // Always try to generate if the essential files exist, to ensure preview matches code.
    if (!finalPreviewHtml && convertedCodeSnippets['index.html'] && convertedCodeSnippets['style.css'] !== undefined) {
        console.warn("Generating fallback preview from modified files.");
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
/* Embedded styles from modified style.css */
${cssContent}
    </style>
</head>
<body>
    ${bodyContent}
</body>
</html>`;
        console.log("Fallback preview generated successfully from modified files.");
    } else if (input.currentPreviewHtml && !finalPreviewHtml){
        // If AI didn't provide one, and we couldn't generate one (e.g., missing index.html), but there was an old one, keep the old one.
        console.log("No new preview provided or generated, retaining previous preview.");
        finalPreviewHtml = input.currentPreviewHtml;
    } else if (!finalPreviewHtml) {
        console.error("Could not generate preview: index.html or style.css content might be missing.");
        finalPreviewHtml = "<!DOCTYPE html><html><head><title>Preview Error</title></head><body><p>Error: Preview could not be generated.</p></body></html>"; // Keep old or show error
    }
     // --- End Preview HTML Generation ---


    // Construct the final output object
    const finalOutput: ModifyWebsiteCodeOutput = {
      websiteStructure: output.websiteStructure,
      codeSnippets: convertedCodeSnippets, // Use the converted record with fallbacks
      previewHtml: finalPreviewHtml, // Use the potentially updated/generated preview
    };


    return finalOutput;
  }
);
