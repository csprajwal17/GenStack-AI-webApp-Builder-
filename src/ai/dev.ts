
/**
 * @fileoverview This file configures the Genkit development server
 * by importing and configuring the AI flows defined in the project.
 * It sets up the necessary plugins, models, and flows for local development and testing.
 */
import {googleAI} from '@genkit-ai/googleai';
import {configureGenkit} from 'genkit';

// Import AI flows
import {websiteBlueprintGeneration} from './flows/website-blueprint-generation';
import {modifyWebsiteCode} from './flows/modify-website-code'; // Import the new flow

export default configureGenkit({
  plugins: [
    googleAI({
      apiVersion: ['v1beta'], // Ensure 'v1beta' is included if needed by models like gemini-1.5-flash
    }),
  ],
  // Define the AI model to use for generation tasks
  model: 'gemini-1.5-flash', // Updated to a valid and available model like gemini-1.5-flash
  // Log level configuration for development
  logLevel: 'debug',
  // Enable OpenTelemetry for tracing and monitoring in development
  enableTracingAndMetrics: true,
  // List of AI flows available in the development server
  flows: [
    websiteBlueprintGeneration,
    modifyWebsiteCode // Add the new flow here
   ],
});

