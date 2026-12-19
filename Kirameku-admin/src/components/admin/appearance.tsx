import { useState } from "react"
import { OptionSelect, fromLabels } from "@/components/admin/option-select"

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
      <OptionSelect
        aria-label="界面主题"
        size="sm"
        value={value}
        onValueChange={(next) => {
          apply(next)
          setValue(next)
          try {
            localStorage.setItem(key, next)
          } catch {
            /* 仅本次生效 */
          }
        }}
        options={fromLabels({ mist: "山岚", neutral: "素白" })}
      />
    </div>
  )
}
