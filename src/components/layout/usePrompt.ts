import { useContext } from 'react';
import { PromptContext, type PromptFn } from './promptContext';

export function usePrompt(): PromptFn {
  const prompt = useContext(PromptContext);
  if (!prompt) {
    throw new Error('usePrompt harus dipakai di dalam <PromptProvider>.');
  }
  return prompt;
}
