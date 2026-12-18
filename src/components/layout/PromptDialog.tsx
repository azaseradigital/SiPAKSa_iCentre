import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { PromptOptions } from './promptContext';

export interface PromptDialogProps extends PromptOptions {
  open: boolean;
  value: string;
  onValueChange: (value: string) => void;
  onCancel: () => void;
  onSubmit: (value: string) => void;
}

export function PromptDialog({
  open,
  value,
  onValueChange,
  onCancel,
  onSubmit,
  title,
  description,
  label,
  placeholder,
  inputType = 'text',
  confirmLabel = 'Simpan',
  cancelLabel = 'Batal',
}: PromptDialogProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent
        className="sm:max-w-md"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          inputRef.current?.focus();
          inputRef.current?.select();
        }}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit(value);
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          <div className="grid gap-2 py-4">
            {label && <Label htmlFor="prompt-dialog-input">{label}</Label>}
            <Input
              id="prompt-dialog-input"
              ref={inputRef}
              type={inputType}
              value={value}
              placeholder={placeholder}
              onChange={(event) => onValueChange(event.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCancel}>
              {cancelLabel}
            </Button>
            <Button type="submit">{confirmLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
