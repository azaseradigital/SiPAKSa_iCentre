import * as React from 'react';
import { PromptDialog } from './PromptDialog';
import { PromptContext, type PromptFn, type PromptOptions } from './promptContext';

export function PromptProvider({ children }: { children: React.ReactNode }) {
  const [options, setOptions] = React.useState<PromptOptions | null>(null);
  const [value, setValue] = React.useState('');
  const resolver = React.useRef<((value: string | null) => void) | null>(null);

  const prompt = React.useCallback<PromptFn>((next) => {
    resolver.current?.(null);
    return new Promise<string | null>((resolve) => {
      resolver.current = resolve;
      setValue(next.defaultValue ?? '');
      setOptions(next);
    });
  }, []);

  const settle = React.useCallback((result: string | null) => {
    resolver.current?.(result);
    resolver.current = null;
    setOptions(null);
  }, []);

  return (
    <PromptContext.Provider value={prompt}>
      {children}
      {options && (
        <PromptDialog
          open
          {...options}
          value={value}
          onValueChange={setValue}
          onCancel={() => settle(null)}
          onSubmit={(result) => settle(result)}
        />
      )}
    </PromptContext.Provider>
  );
}
