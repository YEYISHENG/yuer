import {feedback} from "../ui/feedback";
import { Check } from "lucide-react";
import { useId } from "react";
import { v2SheetIdValues, type V2SheetId } from "../../shared/partnerSpaceContracts";

export const sheetLabels: Record<V2SheetId, string> = {
  preferences: "偏好",
  plans: "计划",
  anniversaries: "纪念日",
  insideJokes: "我们的梗"
};

type SheetCategoryPickerProps = {
  label: string;
  disabled?: boolean;
} & (
  | { mode?: "assign"; value: V2SheetId | ""; onChange: (value: V2SheetId | "") => void }
  | { mode: "filter"; value: V2SheetId | "all"; onChange: (value: V2SheetId | "all") => void }
);

export function SheetCategoryPicker(props: SheetCategoryPickerProps) {
  const name = useId();
  const firstChoice = props.mode === "filter"
    ? { value: "all", label: "全部归类", select: () => props.onChange("all") }
    : { value: "", label: "暂不归类", select: () => props.onChange("") };
  const choices = [firstChoice, ...v2SheetIdValues.map((value) => ({
    value, label: sheetLabels[value], select: () => props.onChange(value)
  }))];

  return (
    <fieldset className="sheet-category-picker" aria-label={props.label} disabled={props.disabled}>
      {props.mode === "filter" ? null : <legend>归入整理页</legend>}
      <div className="sheet-category-options">
        {choices.map((choice) => (
          <label key={choice.value}>
            <input type="radio" name={name} value={choice.value} checked={props.value === choice.value} onChange={()=>{feedback("tick","control");choice.select()}} />
            <span><Check size={14} aria-hidden="true" />{choice.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
