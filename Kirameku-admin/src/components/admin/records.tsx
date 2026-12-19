import { useId, useState, type ReactNode } from "react"
import { ImageIcon, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

export function StatusFilter({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: Record<string, string>
  value: string
  onChange: (value: string) => void
}) {
  const name = useId()
  return (
    <fieldset className="status-filter">
      <legend className="sr-only">{label}</legend>
      {Object.entries({ "": "全部", ...options }).map(([key, title]) => (
        <label key={key}>
          <input
            type="radio"
            name={name}
            value={key}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            checked={value === key}
            onChange={() => onChange(key)}
          />
          {title}
        </label>
      ))}
    </fieldset>
  )
}

export function RecordStatus({
  value,
  children,
}: {
  value: string
  children: ReactNode
}) {
  return (
    <span data-status={value} className="record-status">
      {children}
    </span>
  )
}

export function Thumbnail({ src }: { src?: string | null }) {
  const [failed, setFailed] = useState<string>()
  return (
    <span className="record-thumbnail">
      {src && failed !== src ? (
        <img
          loading="lazy"
          referrerPolicy="no-referrer"
          alt=""
          src={src}
          onError={() => setFailed(src)}
        />
      ) : (
        <ImageIcon aria-hidden="true" />
      )}
    </span>
  )
}

export function DeleteButton({
  onClick,
  disabled = false,
}: {
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="delete-record"
            disabled={disabled}
            aria-label="删除"
            onClick={onClick}
          />
        }
      >
        <Trash2 />
      </TooltipTrigger>
      <TooltipContent>删除</TooltipContent>
    </Tooltip>
  )
}
