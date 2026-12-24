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
import holeExitSheet from '#lib/cubeworld/assets/transition-down-hole-exit.png'
import holeExitData from '#lib/cubeworld/assets/transition-down-hole-exit.json'
import holeEnterSheet from '#lib/cubeworld/assets/transition-down-hole-enter.png'
import holeEnterData from '#lib/cubeworld/assets/transition-down-hole-enter.json'
import minerStatic from '#lib/cubeworld/assets/man-miner-static.png'
import wadeSheet from '#lib/cubeworld/assets/man-lake-activity-wade.png'
import wadeData from '#lib/cubeworld/assets/man-lake-activity-wade.json'
import appleSheet from '#lib/cubeworld/assets/man-lake-activity-apple.png'
import appleData from '#lib/cubeworld/assets/man-lake-activity-apple.json'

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
 * `weight` is how often it's picked, relative to the others for that direction.
 */
export type Transition = { name: string; weight: number; exit?: Anim; enter?: Anim }

const ladder: Transition = {
    name: 'ladder',
    weight: 90,
    exit: fromAseprite(ladderExitSheet, ladderExitData),
    enter: fromAseprite(ladderEnterSheet, ladderEnterData)
}
const helicopter: Transition = {
    name: 'helicopter',
    weight: 10,
    exit: fromAseprite(heliExitSheet, heliExitData),
    enter: fromAseprite(heliEnterSheet, heliEnterData)
}
const hole: Transition = {
    name: 'hole',
    weight: 90,
    exit: fromAseprite(holeExitSheet, holeExitData),
    enter: fromAseprite(holeEnterSheet, holeEnterData)
}

/** Variants per direction; one is picked at random (by weight) each time. No entry = instant. */
export const TRANSITIONS: Partial<Record<Dir, Transition[]>> = {
    up: [ladder, helicopter],
    down: [hole, helicopter]
}

/** the variant a stick picked, or undefined if that direction has none */
export const transitionFor = (dir: Dir, variant: number): Transition | undefined => TRANSITIONS[dir]?.[variant]

/** weighted random index into TRANSITIONS[dir] (0 if that direction has none) */
export function pickVariant(dir: Dir): number {
    const variants = TRANSITIONS[dir] ?? []
    let roll = Math.random() * variants.reduce((sum, t) => sum + t.weight, 0)
    for (let i = 0; i < variants.length; i++) {
        roll -= variants[i].weight
        if (roll < 0) return i
    }
    return 0
}

/** Something a stick does while resting: a looped animation, and how long it keeps at it (min..max seconds). */
export type RelaxActivity = { anim: Anim; time: [min: number, max: number] }

/** By the type of block it rests in. One is picked at random per trip. */
export const RELAX_ACTIVITIES: Partial<Record<BlockType, RelaxActivity[]>> = {
    lake: [
        { anim: fromAseprite(wadeSheet, wadeData), time: [15, 25] },
        { anim: fromAseprite(appleSheet, appleData), time: [10, 15] }
    ]
}

/** the activity a stick's `relaxRoll` (0..1) picks in this type of block, if it has any */
export function relaxActivityFor(type: BlockType, roll: number): RelaxActivity | undefined {
    const activities = RELAX_ACTIVITIES[type] ?? []
    return activities[Math.floor(roll * activities.length)]
}

/** Looped while a stick is `working`, by the type of block it works in. */
export const WORK_ANIMS: Partial<Record<BlockType, Anim>> = {
    mine: staticAnim(minerStatic)
}
