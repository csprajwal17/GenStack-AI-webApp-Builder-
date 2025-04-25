/**
  * @fileOverview Creates and configures a Genkit AI instance.
  * This instance is used throughout the application to interact with AI models.
  */

 import {genkit} from 'genkit';
 import {googleAI} from '@genkit-ai/googleai';

 export const ai = genkit({
   plugins: [
     googleAI({
       apiVersion: ['v1beta'], // Ensure 'v1beta' is included if needed by models like gemini-1.5-flash
     }),
   ],
   models: {
     // Specify the model to use for generation tasks
     'gemini-pro': { // Keeping 'gemini-pro' as an alias if needed, but pointing to flash
       name: 'gemini-1.5-flash',
     },
     'gemini-1.5-flash': { // Explicitly define the desired model
       name: 'gemini-1.5-flash',
     },
   },
   defaultModel: 'gemini-1.5-flash', // Set the default model
   logLevel: 'debug', // Set log level for detailed debugging information
   enableTracingAndMetrics: true, // Enable tracing for development observability
 });
