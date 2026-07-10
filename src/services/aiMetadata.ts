import { ImageMetadata } from '../types';

interface GenerationResult {
  title: string;
  description: string;
  altText: string;
  tags: string[];
}

export async function generateAIMetadata(prompt: string, fileName: string, customApiKey?: string): Promise<GenerationResult> {
  try {
    const response = await fetch('/api/generate-metadata', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt, fileName, customApiKey }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || `HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return {
      title: data.title || '',
      description: data.description || '',
      altText: data.altText || '',
      tags: data.tags || [],
    };
  } catch (error: any) {
    console.error('Client AI generation call failed:', error);
    throw error;
  }
}
