'use client';

import type { FormEvent } from 'react';
import { useState } from 'react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver'; // Requires `npm install file-saver @types/file-saver` if not already installed
import { websiteBlueprintGeneration, type WebsiteBlueprintGenerationOutput } from '@/ai/flows/website-blueprint-generation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { FileText, Folder, Download, Loader2 } from 'lucide-react';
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
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to generate blueprint. Please try again.",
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
        currentFolder = currentFolder.folder(pathParts[i])!;
      }
      currentFolder.file(pathParts[pathParts.length - 1], code);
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

  // Helper function to render the blueprint structure recursively
  const renderBlueprintStructure = (structure: any, level = 0): React.ReactNode => {
    if (typeof structure === 'string') {
        // Handle case where structure is a simple string (e.g., root level)
        const lines = structure.split('\n').filter(line => line.trim() !== '');
        return (
          <ul className="space-y-1">
            {lines.map((line, index) => {
              const indent = line.search(/\S|$/); // Find first non-whitespace character index for indentation
              const isFolder = line.trim().endsWith('/'); // Simple check if it might be a folder
              const name = line.trim().replace(/\/$/, ''); // Remove trailing slash if present
              return (
                <li key={index} className="flex items-center" style={{ marginLeft: `${indent * 0.5}rem` }}>
                  {isFolder ? <Folder className="mr-2 h-4 w-4 text-primary" /> : <FileText className="mr-2 h-4 w-4 text-muted-foreground" />}
                  <span>{name}</span>
                </li>
              );
            })}
          </ul>
        );
    }

    // If structure is an object (though the current output is a string)
    return Object.entries(structure).map(([key, value]) => (
      <li key={key} className="ml-${level * 4}">
        <div className="flex items-center">
            <Folder className="mr-2 h-4 w-4 text-primary" />
            <span>{key}</span>
        </div>
        {typeof value === 'object' && value !== null && (
          <ul className="mt-1 space-y-1">
            {renderBlueprintStructure(value, level + 1)}
          </ul>
        )}
         {typeof value === 'string' && (
            <div className="ml-4 flex items-center text-sm text-muted-foreground">
                <FileText className="mr-2 h-4 w-4" />
                <span>{value}</span>
            </div>
         )}
      </li>
    ));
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
                placeholder="e.g., A blog about space exploration with sections for articles, photos, and contact."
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
      <Card className="shadow-lg">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-2xl font-semibold">Website Blueprint</CardTitle>
            <CardDescription>Visualize the structure and export the code.</CardDescription>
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
        <CardContent>
          <ScrollArea className="h-[calc(100vh-220px)] rounded-md border p-4 bg-secondary/50">
            {isLoading && (
              <div className="flex h-full items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            )}
            {!isLoading && !blueprint && (
              <div className="flex h-full items-center justify-center text-center text-muted-foreground">
                <p>Enter a prompt and click "Generate Blueprint" to see your website structure here.</p>
              </div>
            )}
            {blueprint && (
              <Accordion type="single" collapsible className="w-full">
                <AccordionItem value="structure">
                  <AccordionTrigger className="text-lg font-medium text-primary hover:no-underline">
                    Website Structure
                  </AccordionTrigger>
                  <AccordionContent className="pl-4">
                    <div className="text-sm font-mono whitespace-pre-wrap">
                      {renderBlueprintStructure(blueprint.websiteStructure)}
                    </div>
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="code">
                  <AccordionTrigger className="text-lg font-medium text-primary hover:no-underline">
                    Code Snippets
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
