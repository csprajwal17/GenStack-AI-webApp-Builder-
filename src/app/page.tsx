'use client';

import type { FormEvent } from 'react';
import { useState } from 'react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { websiteBlueprintGeneration, type WebsiteBlueprintGenerationOutput } from '@/ai/flows/website-blueprint-generation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input'; // Input might not be used, but kept for potential future use
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { FileText, Folder, Download, Loader2, Eye, ExternalLink } from 'lucide-react'; // Added ExternalLink icon
import { useToast } from '@/hooks/use-toast';

export default function Home() {
  const [prompt, setPrompt] = useState('');
  const [blueprint, setBlueprint] = useState<WebsiteBlueprintGenerationOutput | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleGenerateBlueprint = async (event: FormEvent) => {
    event.preventDefault();
    setIsLoading(true);
    setBlueprint(null); // Clear previous blueprint

    try {
      const result = await websiteBlueprintGeneration({ prompt });
      setBlueprint(result);
      toast({
        title: "Blueprint Generated",
        description: "Your website blueprint is ready!",
      });
    } catch (error) {
      console.error('Error generating blueprint:', error);
      let errorMessage = "Failed to generate blueprint. Please try again.";
      if (error instanceof Error) {
          errorMessage = error.message; // Display more specific error from flow if available
      }
      toast({
        variant: "destructive",
        title: "Error",
        description: errorMessage,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleExportCode = () => {
    if (!blueprint || !blueprint.codeSnippets) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "No code to export.",
      });
      return;
    }

    const zip = new JSZip();
    Object.entries(blueprint.codeSnippets).forEach(([fileName, code]) => {
      // Create folders if the path includes them
      const pathParts = fileName.split('/');
      let currentFolder = zip;
      for (let i = 0; i < pathParts.length - 1; i++) {
        // Use existing folder or create new one
        const folder = currentFolder.folder(pathParts[i]);
        if (folder) {
            currentFolder = folder;
        }
      }
      currentFolder.file(pathParts[pathParts.length - 1], code || ''); // Ensure code is not undefined
    });

    zip.generateAsync({ type: 'blob' }).then((content) => {
      saveAs(content, 'promptcraft-site.zip');
      toast({
        title: "Code Exported",
        description: "Your website code has been downloaded.",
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


  // Helper function to render the blueprint structure recursively
  const renderBlueprintStructure = (structure: string): React.ReactNode => {
    const lines = structure.split('\n').filter(line => line.trim() !== '');
    return (
      <ul className="space-y-1">
        {lines.map((line, index) => {
          const indent = line.search(/\S|$/); // Find first non-whitespace character index for indentation
          const isFolder = line.trim().endsWith('/'); // Simple check if it might be a folder
          const name = line.trim().replace(/\/$/, ''); // Remove trailing slash if present
          return (
            <li key={index} className="flex items-center" style={{ paddingLeft: `${indent * 0.5}rem` }}>
              {isFolder ? <Folder className="mr-2 h-4 w-4 text-primary flex-shrink-0" /> : <FileText className="mr-2 h-4 w-4 text-muted-foreground flex-shrink-0" />}
              <span className="truncate">{name}</span>
            </li>
          );
        })}
      </ul>
    );
  };


  return (
    <div className="container mx-auto grid min-h-screen grid-cols-1 gap-8 p-4 md:grid-cols-2 md:p-8">
      {/* Left Column: Prompt Input */}
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="text-2xl font-semibold">Craft Your Website</CardTitle>
          <CardDescription>Describe the website you want to build.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleGenerateBlueprint} className="space-y-4">
            <div>
              <Label htmlFor="prompt" className="text-sm font-medium">
                Your Prompt
              </Label>
              <Textarea
                id="prompt"
                placeholder="e.g., A simple portfolio website with a home page displaying projects and an about page."
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                className="mt-1 min-h-[150px] rounded-md border p-2 shadow-sm focus:ring-accent focus:border-accent"
                required
              />
            </div>
            <Button
              type="submit"
              disabled={isLoading || !prompt}
              className="w-full rounded-md bg-primary text-primary-foreground hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 flex items-center justify-center gap-2 transition-opacity duration-300"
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
      <Card className="shadow-lg flex flex-col">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-2xl font-semibold">Website Blueprint</CardTitle>
            <CardDescription>Visualize the structure, preview, and export the code.</CardDescription>
          </div>
          <Button
            onClick={handleExportCode}
            disabled={!blueprint || isLoading}
            variant="outline"
            size="sm"
            className="rounded-md border border-primary text-primary hover:bg-primary/10 focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 transition-opacity duration-300"
          >
            <Download className="mr-2 h-4 w-4" />
            Export Code
          </Button>
        </CardHeader>
        <CardContent className="flex-grow overflow-hidden">
          <ScrollArea className="h-[calc(100vh-220px)] rounded-md border p-4 bg-secondary/50">
            {isLoading && (
              <div className="flex h-full items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            )}
            {!isLoading && !blueprint && (
              <div className="flex h-full items-center justify-center text-center text-muted-foreground">
                <p>Enter a prompt and click "Generate Blueprint" to see your website details here.</p>
              </div>
            )}
            {blueprint && (
              <Accordion type="single" collapsible defaultValue="structure" className="w-full">
                <AccordionItem value="structure">
                  <AccordionTrigger className="text-lg font-medium text-primary hover:no-underline">
                     <Folder className="mr-2 h-5 w-5 text-primary" /> Website Structure
                  </AccordionTrigger>
                  <AccordionContent className="pl-4">
                    <div className="text-sm font-mono whitespace-pre-wrap">
                      {renderBlueprintStructure(blueprint.websiteStructure)}
                    </div>
                  </AccordionContent>
                </AccordionItem>

                {blueprint.previewHtml && (
                 <AccordionItem value="preview">
                    <AccordionTrigger className="text-lg font-medium text-primary hover:no-underline justify-start gap-2">
                       <Eye className="h-5 w-5 text-primary flex-shrink-0" /> Live Preview
                       <Button
                          variant="ghost"
                          size="icon"
                          onClick={(e) => {
                            e.stopPropagation(); // Prevent accordion from toggling
                            handleOpenPreviewInNewTab();
                          }}
                          disabled={!blueprint?.previewHtml || isLoading}
                          className="ml-auto h-6 w-6 text-primary hover:bg-primary/10"
                          aria-label="Open preview in new tab"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Button>
                    </AccordionTrigger>
                    <AccordionContent className="pl-0">
                       <div className="mt-2 border rounded-md overflow-hidden aspect-video bg-white">
                          <iframe
                              srcDoc={blueprint.previewHtml}
                              title="Website Preview"
                              className="w-full h-full border-0"
                              sandbox="allow-same-origin" // Restrictive sandbox for security
                          />
                       </div>
                    </AccordionContent>
                  </AccordionItem>
                )}

                <AccordionItem value="code">
                  <AccordionTrigger className="text-lg font-medium text-primary hover:no-underline">
                    <FileText className="mr-2 h-5 w-5 text-primary" /> Code Snippets
                  </AccordionTrigger>
                  <AccordionContent>
                    <Accordion type="multiple" className="w-full space-y-2">
                      {Object.entries(blueprint.codeSnippets).map(([fileName, code]) => (
                        <AccordionItem key={fileName} value={fileName} className="rounded-md border bg-card p-0">
                          <AccordionTrigger className="px-4 py-2 text-sm font-medium hover:no-underline">
                            <FileText className="mr-2 h-4 w-4 text-muted-foreground flex-shrink-0" />
                            <span className="truncate">{fileName}</span>
                          </AccordionTrigger>
                          <AccordionContent className="px-4 pb-4 pt-0">
                            <pre className="mt-2 max-h-60 overflow-auto rounded-md bg-muted p-3 text-xs font-mono text-foreground">
                              <code>{code}</code>
                            </pre>
                          </AccordionContent>
                        </AccordionItem>
                      ))}
                    </Accordion>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            )}
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}
