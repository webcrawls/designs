import type { Dir } from './sticks'
import type { BlockType } from './blocks'

import ladderExitSheet from '#lib/cubeworld/assets/transition-ladder-exit.png'
import ladderExitData from '#lib/cubeworld/assets/transition-ladder-exit.json'
import ladderEnterSheet from '#lib/cubeworld/assets/transition-ladder-enter.png'
import ladderEnterData from '#lib/cubeworld/assets/transition-ladder-enter.json'
import heliExitSheet from '#lib/cubeworld/assets/transition-helicopter-exit.png'
import heliExitData from '#lib/cubeworld/assets/transition-helicopter-exit.json'
import heliEnterSheet from '#lib/cubeworld/assets/transition-helicopter-enter.png'
import heliEnterData from '#lib/cubeworld/assets/transition-helicopter-enter.json'
import minerStatic from '#lib/cubeworld/assets/man-miner-static.png'

export type Frame = { x: number; y: number; w: number; h: number; /** seconds */ duration: number }

export type Anim = {
    sheet: string
    sheetW: number
    sheetH: number
    frames: Frame[]
    /** total length in seconds */
    duration: number
}

type AsepriteFrame = { frame: { x: number; y: number; w: number; h: number }; duration: number }
type AsepriteData = {
    frames: AsepriteFrame[] | Record<string, AsepriteFrame> // "Array" or "Hash" export
    meta: { size: { w: number; h: number } }
}

/** Build an animation from an Aseprite sprite sheet + its JSON export (either format). */
export function fromAseprite(sheet: string, data: AsepriteData): Anim {
    const raw = Array.isArray(data.frames) ? data.frames : Object.values(data.frames)
    const frames = raw.map(({ frame, duration }) => ({ ...frame, duration: duration / 1000 }))
    return {
        sheet,
        sheetW: data.meta.size.w,
        sheetH: data.meta.size.h,
        frames,
        duration: frames.reduce((t, f) => t + f.duration, 0)
    }
}

/** A single 64x64 image as a one-frame animation (for static art without a JSON export). */
export function staticAnim(sheet: string, size = 64): Anim {
    return { sheet, sheetW: size, sheetH: size, frames: [{ x: 0, y: 0, w: size, h: size, duration: 1 }], duration: 1 }
}

/** the frame showing `elapsed` seconds in (clamped to the last frame) */
export function frameAt(anim: Anim, elapsed: number): Frame {
    let t = 0
    for (const f of anim.frames) {
        t += f.duration
        if (elapsed < t) return f
    }
    return anim.frames[anim.frames.length - 1]
}

/**
 * One way of getting from block to block. `exit` plays in the block being left, `enter` in the
 * block being entered. Either can be missing: that half is instant.
 */
export type Transition = { name: string; exit?: Anim; enter?: Anim }

/** Variants per direction; one is picked at random each time. No entry = instant. */
export const TRANSITIONS: Partial<Record<Dir, Transition[]>> = {
    up: [
        {
            name: 'ladder',
            exit: fromAseprite(ladderExitSheet, ladderExitData),
            enter: fromAseprite(ladderEnterSheet, ladderEnterData)
        },
        {
            name: 'helicopter',
            exit: fromAseprite(heliExitSheet, heliExitData),
            enter: fromAseprite(heliEnterSheet, heliEnterData)
        }
    ]
}

/** the variant a stick picked, or undefined if that direction has none */
export const transitionFor = (dir: Dir, variant: number): Transition | undefined => TRANSITIONS[dir]?.[variant]

/** Looped while a stick is `working`, by the type of block it works in. */
export const WORK_ANIMS: Partial<Record<BlockType, Anim>> = {
    mine: staticAnim(minerStatic)
}
