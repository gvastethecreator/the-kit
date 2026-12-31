import * as React from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { NumberField } from "@/components/ui/number-field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AnimationEngine } from "@/lib/animation/engine";
import type { MotionPreference } from "@/lib/animation/motion";
import type { ControlSkin } from "@/lib/control-skin";
import type { TableCellEditor } from "@/lib/table-data";

interface CellEditorProps {
  editor: TableCellEditor;
  value: unknown;
  /** The column and the row. */
  label: string;
  skin: ControlSkin;
  animationEngine?: AnimationEngine;
  motion?: MotionPreference;
  onCommit: (value: number | string | boolean) => void;
}

function NumberCell({
  editor,
  value,
  label,
  skin,
  animationEngine,
  motion,
  onCommit,
}: Omit<CellEditorProps, "editor" | "value"> & {
  editor: Extract<TableCellEditor, { type: "number" }>;
  value: number;
}) {
  const [draft, setDraft] = React.useState(value);
  const [from, setFrom] = React.useState(value);
  if (from !== value) {
    setFrom(value);
    setDraft(value);
  }
  return (
    <NumberField
      skin={skin}
      animationEngine={animationEngine}
      motion={motion}
      variant="inline"
      size="sm"
      value={draft}
      min={editor.min}
      max={editor.max}
      step={editor.step}
      aria-label={label}
      onValueChange={setDraft}
      onValueCommit={(next) => {
        if (next !== value) onCommit(next);
        // The row says the value: an app that does not take it leaves the one there was.
        setDraft(value);
      }}
    />
  );
}

/** The field of a cell. */
export default function CellEditor({ editor, value, ...props }: CellEditorProps) {
  const { label, motion, onCommit } = props;
  if (editor.type === "number")
    return <NumberCell {...props} editor={editor} value={Number(value)} />;
  if (editor.type === "checkbox")
    return (
      <Checkbox
        motion={motion}
        size="sm"
        checked={Boolean(value)}
        aria-label={label}
        onCheckedChange={(next) => onCommit(next)}
      />
    );
  return (
    <Select
      value={String(value)}
      onValueChange={(next) => {
        if (typeof next === "string") onCommit(next);
      }}
    >
      <SelectTrigger size="sm" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {editor.options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
