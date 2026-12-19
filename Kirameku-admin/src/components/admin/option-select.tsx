import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

type Option = { value: string; label: string }

export function fromLabels(labels: Record<string, string>) {
  return Object.entries(labels).map(([value, label]) => ({ value, label }))
}

// An existing record can have a legacy status absent from the current choices.
export function statusOptions(
  labels: Record<string, string>,
  current?: string
) {
  const options = fromLabels(labels)
  if (current && !Object.hasOwn(labels, current))
    options.unshift({ value: current, label: current })
  return options
}

type Props = {
  options: Option[]
  id?: string
  name?: string
  "aria-label"?: string
  size?: "sm" | "default"
  value?: string
  defaultValue?: string
  onValueChange?: (next: string) => void
  disabled?: boolean
  separateAfter?: number
}

export function OptionSelect({
  options,
  id,
  name,
  size,
  value,
  defaultValue,
  disabled,
  onValueChange,
  separateAfter,
  "aria-label": label,
}: Props) {
  function group(items: Option[]) {
    return (
      <SelectGroup>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectGroup>
    )
  }

  return (
    <Select<string>
      items={options}
      name={name}
      value={value}
      defaultValue={defaultValue}
      disabled={disabled}
      onValueChange={(next) => {
        if (next !== null) onValueChange?.(next)
      }}
    >
      <SelectTrigger
        id={id}
        aria-label={label}
        size={size}
        className="max-w-full min-w-0"
      >
        <SelectValue className="min-w-0 truncate" />
      </SelectTrigger>
      <SelectContent align="start" alignItemWithTrigger={false} sideOffset={6}>
        {separateAfter && separateAfter < options.length ? (
          <>
            {group(options.slice(0, separateAfter))}
            <SelectSeparator />
            {group(options.slice(separateAfter))}
          </>
        ) : (
          group(options)
        )}
      </SelectContent>
    </Select>
  )
}
