import { group } from "./original/geometry.js"
export * from "./original/geometry.js"
export { cm, mm, tank200 } from "./original/layout.mjs"

export function tag(part,item) {
  if(!item) return
  part.name ||= item.name || item.code
  part.userData.equipmentName = item.name || item.code
  part.userData.equipmentId = item.id
  part.userData.type = item.type
}

export function mounted(parent, item) {
  const part = group(parent)
  tag(part,item)
  return part
}
