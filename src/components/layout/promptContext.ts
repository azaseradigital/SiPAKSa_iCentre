import { createContext } from 'react';
import type { ReactNode } from 'react';

export interface PromptOptions {
  title: ReactNode;
  description?: ReactNode;
  label?: string;
  defaultValue?: string;
  placeholder?: string;
  inputType?: 'text' | 'password';
  confirmLabel?: string;
  cancelLabel?: string;
}

export type PromptFn = (options: PromptOptions) => Promise<string | null>;

export const PromptContext = createContext<PromptFn | null>(null);
