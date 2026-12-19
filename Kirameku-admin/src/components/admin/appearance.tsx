import { useState } from "react"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"

const key = "kirameku-admin.appearance"
function apply(value: string) {
  document.documentElement.dataset.appearance =
    value === "neutral" ? "neutral" : "mist"
}

export function initAppearance() {
  try {
    apply(localStorage.getItem(key) ?? "mist")
  } catch {
    apply("mist")
  }
}

export function Appearance() {
  const [value, setValue] = useState(
    document.documentElement.dataset.appearance
  )
  return (
    <div className="appearance">
      <NativeSelect
        aria-label="界面主题"
        size="sm"
        value={value}
        onChange={(event) => {
          const next = event.target.value
          apply(next)
          setValue(next)
          try {
            localStorage.setItem(key, next)
          } catch {
            /* 仅本次生效 */
          }
        }}
      >
        <NativeSelectOption value="mist">山岚</NativeSelectOption>
        <NativeSelectOption value="neutral">素白</NativeSelectOption>
      </NativeSelect>
    </div>
  )
}
