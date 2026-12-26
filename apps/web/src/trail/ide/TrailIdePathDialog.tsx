import { T, useGT } from "gt-react";
import { useState } from "react";

import { Button } from "../../components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "../../components/ui/dialog";
import { Input } from "../../components/ui/input";

export function TrailIdePathDialog({
  open,
  title,
  description,
  confirmLabel,
  initialValue,
  onOpenChange,
  onConfirm,
}: {
  readonly open: boolean;
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
  readonly initialValue?: string;
  readonly onOpenChange: (open: boolean) => void;
  readonly onConfirm: (value: string) => void;
}) {
  const gt = useGT();
  const [value, setValue] = useState(initialValue ?? "");
  return (
    <Dialog
      onOpenChange={(next) => {
        onOpenChange(next);
        if (next) setValue(initialValue ?? "");
      }}
      open={open}
    >
      <DialogPopup>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4 p-6 pt-1"
          onSubmit={(event) => {
            event.preventDefault();
            const trimmed = value.trim();
            if (!trimmed) return;
            onConfirm(trimmed);
            onOpenChange(false);
          }}
        >
          <Input
            autoFocus
            dir="ltr"
            onChange={(event) => setValue(event.target.value)}
            value={value}
          />
          <DialogFooter>
            <Button onClick={() => onOpenChange(false)} type="button" variant="ghost">
              <T>Cancel</T>
            </Button>
            <Button type="submit">{confirmLabel || gt`Create`}</Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
