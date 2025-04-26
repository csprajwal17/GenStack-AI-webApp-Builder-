

'use client';

import type { FormEvent } from 'react';
import { useState, useEffect } from 'react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { websiteBlueprintGeneration, type WebsiteBlueprintGenerationOutput } from '@/ai/flows/website-blueprint-generation';
import { modifyWebsiteCode, type ModifyWebsiteCodeInput } from '@/ai/flows/modify-website-code'; // Import modification flow
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input'; // Keep input if needed elsewhere, otherwise remove
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { FileText, Folder, Download, Loader2, Eye, ExternalLink, Wand2 } from 'lucide-react'; // Replaced FolderZip with Folder
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog"


export default function Home() {
  const [prompt, setPrompt] = useState('');
  const [blueprint, setBlueprint] = useState<WebsiteBlueprintGenerationOutput | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isModifying, setIsModifying] = useState(false); // State for modification loading
  const [modificationFeedback, setModificationFeedback] = useState('');
  const [isModifyDialogOpen, setIsModifyDialogOpen] = useState(false);
  const [originalPrompt, setOriginalPrompt] = useState(''); // Store the initial prompt
  const { toast } = useToast();

  const handleGenerateBlueprint = async (event: FormEvent) => {
    event.preventDefault();
    setIsLoading(true);
    setBlueprint(null); // Clear previous blueprint
    setOriginalPrompt(prompt); // Store the prompt used for generation

    try {
      const result = await websiteBlueprintGeneration({ prompt });
      setBlueprint(result);
      toast({
        title: "Blueprint Generated",
        description: "Your HTML/CSS/JS website blueprint is ready!",
      });
    } catch (error) {
      console.error('Error generating blueprint:', error);
      let errorMessage = "Failed to generate blueprint. Please try again.";
      if (error instanceof Error) {
          // Attempt to parse GenkitError details if possible
           const genkitError = error as any;
           if (genkitError.details && genkitError.details.message) {
               errorMessage = genkitError.details.message;
           } else if (genkitError.message) {
               errorMessage = genkitError.message;
           }
      }
      toast({
        variant: "destructive",
        title: "Generation Error",
        description: errorMessage,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleModifyCode = async () => {
     if (!blueprint || !modificationFeedback || !originalPrompt) {
       toast({
         variant: "destructive",
         title: "Error",
         description: "Missing blueprint, feedback, or original prompt to modify.",
       });
       return;
     }
     setIsModifying(true);

     try {
        const modificationInput: ModifyWebsiteCodeInput = {
            originalPrompt: originalPrompt,
            currentCodeSnippets: blueprint.codeSnippets,
            userFeedback: modificationFeedback,
            currentWebsiteStructure: blueprint.websiteStructure, // Pass current structure
            currentPreviewHtml: blueprint.previewHtml, // Pass current preview
        };
        const result = await modifyWebsiteCode(modificationInput);
        setBlueprint(result); // Update blueprint with modifications
        setModificationFeedback(''); // Clear feedback input
        setIsModifyDialogOpen(false); // Close the dialog
        toast({
            title: "Code Modified",
            description: "Your HTML/CSS/JS code has been updated.",
        });
     } catch (error) {
        console.error('Error modifying code:', error);
        let errorMessage = "Failed to modify code. Please try again.";
         if (error instanceof Error) {
           // Attempt to parse GenkitError details if possible
            const genkitError = error as any;
            if (genkitError.details && genkitError.details.message) {
                errorMessage = genkitError.details.message;
            } else if (genkitError.message) {
                errorMessage = genkitError.message;
            }
       }
        toast({
            variant: "destructive",
            title: "Modification Error",
            description: errorMessage,
        });
     } finally {
        setIsModifying(false);
     }
  };

  const handleExportCode = () => {
    if (!blueprint || !blueprint.codeSnippets || Object.keys(blueprint.codeSnippets).length === 0) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "No code generated to export.",
      });
      return;
    }

    const zip = new JSZip();
    Object.entries(blueprint.codeSnippets).forEach(([fileName, code]) => {
      // No complex folder structure needed for basic HTML/CSS/JS usually
      zip.file(fileName, code || ''); // Ensure code is not undefined
    });

    zip.generateAsync({ type: 'blob' }).then((content) => {
      saveAs(content, 'promptcraft-website.zip');
      toast({
        title: "Code Exported",
        description: "Your website code (HTML/CSS/JS) has been downloaded.",
      });
    }).catch(err => {
        console.error('Error creating zip file:', err);
        toast({
          variant: "destructive",
          title: "Export Error",
          description: "Failed to export code. Please try again.",
        });
    });
  };

  const handleOpenPreviewInNewTab = () => {
    if (!blueprint?.previewHtml) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "No preview available to open.",
      });
      return;
    }
    try {
      // Use a data URI to open the HTML content in a new tab
      const previewWindow = window.open();
      if (previewWindow) {
        previewWindow.document.open();
        // Write the self-contained HTML (which should include inline styles)
        previewWindow.document.write(blueprint.previewHtml);
        previewWindow.document.close();
      } else {
          toast({
            variant: "destructive",
            title: "Error",
            description: "Could not open new tab. Please check your browser's pop-up settings.",
          });
      }

    } catch (error) {
       console.error('Error opening preview in new tab:', error);
        toast({
          variant: "destructive",
          title: "Error",
          description: "Failed to open preview in a new tab.",
        });
    }
  };


  // Helper function to render the blueprint structure (simple list)
  const renderBlueprintStructure = (structure: string): React.ReactNode => {
    const lines = structure.split('\n').filter(line => line.trim() !== '' && line.trim().startsWith('-'));
    return (
      <ul className="space-y-1">
        {lines.map((line, index) => {
          const name = line.trim().substring(1).trim(); // Remove leading '-' and trim
           // Simple check for common file types
           const isHtml = name.endsWith('.html');
           const isCss = name.endsWith('.css');
           const isJs = name.endsWith('.js');
           let icon = <FileText className="mr-2 h-4 w-4 text-muted-foreground flex-shrink-0" />; // Default icon
           if (isHtml) icon = <FileText className="mr-2 h-4 w-4 text-blue-400 flex-shrink-0" />; // Example color
           else if (isCss) icon = <FileText className="mr-2 h-4 w-4 text-purple-400 flex-shrink-0" />; // Example color
           else if (isJs) icon = <FileText className="mr-2 h-4 w-4 text-yellow-400 flex-shrink-0" />; // Example color

          return (
            <li key={index} className="flex items-center">
              {icon}
              <span className="truncate">{name}</span>
            </li>
          );
        })}
      </ul>
    );
  };

   // Reset modification feedback when dialog is closed
  useEffect(() => {
    if (!isModifyDialogOpen) {
      setModificationFeedback('');
    }
  }, [isModifyDialogOpen]);


  return (
    <div className="container mx-auto grid min-h-screen grid-cols-1 gap-8 p-4 md:grid-cols-2 md:p-8 bg-background text-foreground">
      {/* Left Column: Prompt Input */}
      <Card className="shadow-lg bg-card text-card-foreground border-border">
        <CardHeader>
          <CardTitle className="text-2xl font-semibold">Craft Your Website</CardTitle>
          <CardDescription className="text-muted-foreground">Describe the HTML, CSS, and JavaScript website you want to build.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleGenerateBlueprint} className="space-y-4">
            <div>
              <Label htmlFor="prompt" className="text-sm font-medium">
                Your Prompt
              </Label>
              <Textarea
                id="prompt"
                placeholder="e.g., A simple landing page with a large hero image, a description section, and a contact button. Use a blue theme."
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                className="mt-1 min-h-[150px] rounded-md border border-input bg-input p-2 shadow-sm focus:ring-ring focus:border-ring text-foreground placeholder:text-muted-foreground"
                required
                disabled={isLoading || isModifying} // Disable while loading or modifying
              />
            </div>
            <Button
              type="submit"
              disabled={isLoading || isModifying || !prompt}
              className="w-full rounded-md bg-primary text-primary-foreground hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 flex items-center justify-center gap-2 transition-opacity duration-300"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                'Generate Blueprint'
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Right Column: Blueprint Visualization and Code Export */}
      <Card className="shadow-lg flex flex-col bg-card text-card-foreground border-border">
        <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border pb-4">
          <div className="flex-1">
            <CardTitle className="text-2xl font-semibold">Website Blueprint</CardTitle>
            <CardDescription className="text-muted-foreground">Visualize structure, preview, modify, and export code.</CardDescription>
          </div>
          <div className="flex gap-2">
             {/* Modify Code Dialog Trigger */}
             <Dialog open={isModifyDialogOpen} onOpenChange={setIsModifyDialogOpen}>
                <DialogTrigger asChild>
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={!blueprint || isLoading || isModifying}
                        className="rounded-md border-primary text-primary hover:bg-accent hover:text-accent-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 transition-opacity duration-300"
                        // className="rounded-md border border-primary text-primary hover:bg-primary/10 focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 transition-opacity duration-300"
                    >
                        <Wand2 className="mr-2 h-4 w-4" />
                        Modify Code
                    </Button>
                </DialogTrigger>
                 <DialogContent className="sm:max-w-[425px] bg-card border-border text-card-foreground">
                    <DialogHeader>
                    <DialogTitle>Modify Website Code</DialogTitle>
                    <DialogDescription className="text-muted-foreground">
                        Describe the changes you want to make to the HTML, CSS, or JavaScript. Be specific.
                    </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid grid-cols-4 items-start gap-4"> {/* Changed items-center to items-start */}
                            <Label htmlFor="feedback" className="text-right col-span-1 pt-2"> {/* Added padding top */}
                                Feedback
                            </Label>
                             <Textarea
                                id="feedback"
                                value={modificationFeedback}
                                onChange={(e) => setModificationFeedback(e.target.value)}
                                placeholder="e.g., 'Change the heading color to green in style.css', 'Add an alert when the button in index.html is clicked in script.js', 'Increase the padding on the main section.'"
                                className="col-span-3 min-h-[100px] border-input bg-input text-foreground placeholder:text-muted-foreground focus:ring-ring"
                            />
                        </div>
                    </div>
                    <DialogFooter>
                     <DialogClose asChild>
                        <Button type="button" variant="secondary" disabled={isModifying}>
                            Cancel
                        </Button>
                    </DialogClose>
                    <Button
                        type="button"
                        onClick={handleModifyCode}
                        disabled={isModifying || !modificationFeedback}
                        className="flex items-center gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
                    >
                        {isModifying ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Applying Changes...
                            </>
                        ) : (
                           <>
                             <Wand2 className="h-4 w-4" />
                             Apply Changes
                           </>
                        )}
                    </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

             {/* Export Code Button */}
            <Button
                onClick={handleExportCode}
                disabled={!blueprint || isLoading || isModifying || Object.keys(blueprint?.codeSnippets ?? {}).length === 0}
                variant="outline"
                size="sm"
                className="rounded-md border-primary text-primary hover:bg-accent hover:text-accent-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 transition-opacity duration-300"
                // className="rounded-md border border-primary text-primary hover:bg-primary/10 focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 transition-opacity duration-300"
            >
                <Download className="mr-2 h-4 w-4" />
                Export Code
            </Button>
          </div>
        </CardHeader>
        <CardContent className="flex-grow overflow-hidden p-0"> {/* Remove padding */}
          {/* Adjust height calculation if header height changes */}
          <ScrollArea className="h-[calc(100vh-230px)]" > {/* Add padding inside scroll area */}
             <div className="p-4"> {/* Add padding here */}
                {(isLoading || isModifying) && ( // Show loader for both generation and modification
                <div className="flex h-full items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <p className="ml-2 text-muted-foreground">{isModifying ? 'Applying modifications...' : 'Generating blueprint...'}</p>
                </div>
                )}
                {!isLoading && !isModifying && !blueprint && (
                <div className="flex h-full items-center justify-center text-center text-muted-foreground">
                    <p>Enter a prompt and click "Generate Blueprint" to see your website details here.</p>
                </div>
                )}
                {blueprint && !(isLoading || isModifying) && ( // Only show blueprint when not loading/modifying
                <Accordion type="single" collapsible defaultValue="structure" className="w-full">
                    <AccordionItem value="structure" className="border-b border-border">
                    <AccordionTrigger className="text-lg font-medium text-primary hover:no-underline py-3">
                        <Folder className="mr-2 h-5 w-5 text-primary" /> File Structure
                    </AccordionTrigger>
                    <AccordionContent className="pl-4 pt-2 pb-3">
                         {/* Ensure structure exists before rendering */}
                        {blueprint.websiteStructure ? (
                            <div className="text-sm font-mono whitespace-pre-wrap text-foreground">
                            {renderBlueprintStructure(blueprint.websiteStructure)}
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground">Structure not available.</p>
                        )}
                    </AccordionContent>
                    </AccordionItem>

                    {blueprint.previewHtml && (
                    <AccordionItem value="preview" className="border-b border-border">
                        {/* Separate Trigger and Button */}
                        <div className="flex items-center justify-between py-3">
                            <AccordionTrigger className="flex-1 text-lg font-medium text-primary hover:no-underline p-0">
                            <Eye className="mr-2 h-5 w-5 text-primary flex-shrink-0" /> Live Preview
                            </AccordionTrigger>
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={handleOpenPreviewInNewTab}
                            disabled={!blueprint?.previewHtml || isLoading || isModifying}
                            className="h-6 w-6 text-primary hover:bg-accent ml-2 flex-shrink-0"
                            aria-label="Open preview in new tab"
                            >
                            <ExternalLink className="h-4 w-4" />
                            </Button>
                        </div>
                        <AccordionContent className="pl-0 pb-3 pt-0">
                        <div className="mt-1 border border-border rounded-md overflow-hidden aspect-video bg-white">
                            <iframe
                                srcDoc={blueprint.previewHtml}
                                title="Website Preview"
                                className="w-full h-full border-0"
                                sandbox="allow-scripts allow-same-origin" // Allow scripts needed for basic JS interaction, but restrict heavily
                            />
                        </div>
                        </AccordionContent>
                    </AccordionItem>
                    )}

                    <AccordionItem value="code" className="border-b-0"> {/* Remove border from last item */}
                    <AccordionTrigger className="text-lg font-medium text-primary hover:no-underline py-3">
                        <Folder className="mr-2 h-5 w-5 text-primary" /> Code Snippets {/* Changed to Folder */}
                    </AccordionTrigger>
                    <AccordionContent className="pt-2 pb-1"> {/* Adjust padding */}
                        <Accordion type="multiple" className="w-full space-y-2">
                        {Object.entries(blueprint.codeSnippets).map(([fileName, code]) => (
                            <AccordionItem key={fileName} value={fileName} className="rounded-md border border-border bg-muted/30 overflow-hidden">
                             <AccordionTrigger className="px-4 py-2 text-sm font-medium hover:no-underline text-foreground [&[data-state=open]>svg]:text-primary">
                                <div className="flex items-center overflow-hidden"> {/* Flex container for icon and text */}
                                    {fileName.endsWith('.html') && <FileText className="mr-2 h-4 w-4 text-blue-400 flex-shrink-0" />}
                                    {fileName.endsWith('.css') && <FileText className="mr-2 h-4 w-4 text-purple-400 flex-shrink-0" />}
                                    {fileName.endsWith('.js') && <FileText className="mr-2 h-4 w-4 text-yellow-400 flex-shrink-0" />}
                                    {!fileName.endsWith('.html') && !fileName.endsWith('.css') && !fileName.endsWith('.js') && (
                                        <FileText className="mr-2 h-4 w-4 text-muted-foreground flex-shrink-0" />
                                    )}
                                    <span className="truncate">{fileName}</span>
                                </div>
                             </AccordionTrigger>
                            <AccordionContent className="px-4 pb-3 pt-0">
                                <pre className="mt-1 max-h-60 overflow-auto rounded-md bg-background p-3 text-xs font-mono text-foreground border border-border">
                                <code>{code || ''}</code> {/* Ensure code is not null/undefined */}
                                </pre>
                            </AccordionContent>
                            </AccordionItem>
                        ))}
                        </Accordion>
                    </AccordionContent>
                    </AccordionItem>
                </Accordion>
                )}
             </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}

