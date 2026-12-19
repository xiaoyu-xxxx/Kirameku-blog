import { useState, type ComponentProps } from "react"
import { FileArchive, ImagePlus } from "lucide-react"
import { Input } from "@/components/ui/input"

type FileInputProps = Pick<
  ComponentProps<typeof Input>,
  "id" | "name" | "disabled" | "required" | "accept" | "multiple" | "onChange"
>

export function FileInput({
  accept,
  multiple,
  onChange,
  ...props
}: FileInputProps) {
  const [filename, setFilename] = useState("")
  const zip = accept?.includes(".zip")
  const Icon = zip ? FileArchive : ImagePlus
  return (
    <div className="file-control">
      <Input
        {...props}
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={(event) => {
          const input = event.currentTarget
          onChange?.(event)
          // Immediate uploads clear the input so the same file can be selected again.
          setFilename(input.files?.[0]?.name ?? "")
        }}
      />
      <span aria-hidden="true">
        <Icon />
        {zip ? "选择 ZIP" : "选择图片"}
      </span>
      <span className="truncate">
        {filename ||
          (multiple ? "支持多选" : zip ? "未选择文件" : "选择后上传")}
      </span>
    </div>
  )
}
