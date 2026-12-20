import * as THREE from 'three'
import { LOSS_ID, type LossLink } from '../layout'
import { HAND_FONT, labelStyle } from '../stage/overlay'
import { addSolid, THEMES, type StageItem } from '../stage/scene'
import { ROLES } from '../../palette'

/** Two lines of handwriting: a name and what it means. */
function fillLabel(el: HTMLElement, title: string, detail: string): void {
  for (const [text, fontSize] of [[title, '15px'], [detail, '12px']]) {
    const line = document.createElement('div')
    line.textContent = text
    Object.assign(line.style, { fontFamily: HAND_FONT, fontSize })
    el.appendChild(line)
  }
}

export interface LossHandlers {
  onOpen: () => void
  /** The pointer or the focus is on the label. Over the 3D link, the stage reports the hover itself. */
  onHover: (over: boolean) => void
}

/**
 * The loss is not a layer, so it is not a box: it is the link that compares the output with something
 * outside the network, drawn as a ghost.
 */
export function buildLoss(group: THREE.Group, loss: LossLink, theme: 'light' | 'dark', on?: LossHandlers): StageItem[] {
  const { info, ghost: g, from, to } = loss
  const t = THEMES[theme]
  const pink = new THREE.Color(ROLES.loss.color)
  const mid = (from + to) / 2
  const size = (to - from) / 2.4 // 1 for a short network
  const { z } = g
  const outputY = loss.outputY ?? g.y
  const y = (outputY + g.y) / 2

  // Two arrows that meet: the output and its counterpart are compared.
  const mat = new THREE.MeshBasicMaterial({ color: pink })
  const half = (to - from) / 2 - 0.1
  const head = 0.34 * size
  for (const side of [-1, 1]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * size, 0.045 * size, half - head, 10), mat)
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.15 * size, head, 14), mat)
    const start = new THREE.Vector3(side < 0 ? from : to, side < 0 ? outputY : g.y, z)
    const end = new THREE.Vector3(mid, y, z)
    const tangent = end.clone().sub(start).normalize()
    rod.position.copy(start).lerp(end, 0.35)
    tip.position.copy(end).addScaledVector(tangent, -head * 0.6)
    const up = new THREE.Vector3(0, 1, 0)
    rod.quaternion.setFromUnitVectors(up, tangent)
    tip.quaternion.setFromUnitVectors(up, tangent)
    group.add(rod, tip)
  }
  // The link is thin: an invisible box around it takes the pointer.
  const reach = 0.4 * size
  const target = new THREE.Mesh(new THREE.BoxGeometry(to - from, 2 * reach + Math.abs(outputY - g.y), 2 * reach), new THREE.MeshBasicMaterial({ visible: false }))
  target.position.set(mid, y, z)
  const none = new THREE.LineSegments()
  group.add(target, none)

  const label = document.createElement('button')
  label.type = 'button'
  label.title = 'What does training minimize?'
  label.dataset.testid = 'label3d-loss'
  Object.assign(label.style, labelStyle(theme), { pointerEvents: 'auto', cursor: 'pointer' })
  fillLabel(label, 'Loss', info.name)
  label.onclick = () => on?.onOpen()
  label.onpointerenter = label.onfocus = () => on?.onHover(true)
  label.onpointerleave = label.onblur = () => on?.onHover(false)

  const ghostLabel = document.createElement('div')
  ghostLabel.dataset.testid = 'label3d-target'
  Object.assign(ghostLabel.style, labelStyle(theme))
  fillLabel(ghostLabel, info.against.title, info.against.detail)

  return [
    {
      key: LOSS_ID, label, labelAbove: true,
      solids: [{ mesh: target, mats: [mat], baseColors: [pink], strokeMat: new THREE.LineBasicMaterial(), extra: none }],
      min: [from, Math.min(outputY, g.y) - reach, z - reach], max: [to, Math.max(outputY, g.y) + reach, z + reach],
    },
    {
      key: LOSS_ID, label: ghostLabel, labelPriority: 1,
      solids: [addSolid(group, [g.x, g.y, z], [g.w, g.h, g.d], ROLES[info.against.kind === 'external-model' ? 'fixed' : 'tensor'].color, t.stroke, LOSS_ID, { opacity: 0.3, dash: 0.12 * size })],
      min: [to, 0, z - g.d / 2], max: [to + g.w, g.h, z + g.d / 2],
    },
  ]
}
