import type { BuffDef } from './blocks'

export type StickState =
    | 'idle'
    | 'walking'
    | 'transition'
    | 'working'
    | 'resting'
    /** at an event; stays until the event ends */
    | 'partying'
export type Dir = 'left' | 'right' | 'up' | 'down'
/** what the stick has decided to do (it may still be walking there) */
export type Activity = 'work' | 'rest' | 'party'

/**
 * A buff a stick carries. `remaining` only counts down once `ticking`, which starts the first time
 * the stick starts working (so it's spent on the job, not on the walk/rest before it).
 */
export type Buff = { stat: BuffDef['stat']; mult: number; remaining: number; ticking: boolean }

/** blocks per second */
export const WALK_SPEED = 0.5

/** seconds a stick stands around before deciding what to do next */
export const IDLE_TIME: [min: number, max: number] = [2, 5]
/** seconds a rest lasts at least, even with full energy. Activities have their own (RELAX_ACTIVITIES) */
export const REST_TIME: [min: number, max: number] = [4, 8]
/** how many blocks away a stick will go to rest somewhere other than home (e.g. a lake) */
export const REST_RANGE = 3
/** how far (in blocks) a stick resting at home waddles at a time */
export const WADDLE_DISTANCE = 0.2

/** energy lost per second of work (full -> tired in ~25s) */
export const WORK_DRAIN = 1 / 30
/** energy gained per second of rest */
export const REST_GAIN = 1 / 10
/** stops working at or below this energy */
export const TIRED = 0.2

export type Stick = {
    id: string
    /** the room this stick lives in */
    homeId: string
    /** the block it's currently in (moves with the block if the block is dragged) */
    blockId: string
    /** horizontal position inside the block, in cells: 0 = left edge, 1 = right edge (2 in a 2-wide block) */
    x: number
    /** random -1..1, new for each trip: how high/low it's drawn in blocks with a `relax` spread */
    y: number
    /** random 0..1, new for each trip: which of the block's RELAX_ACTIVITIES it does there */
    relaxRoll: number
    /** 1 = facing right, -1 = facing left */
    facing: 1 | -1
    state: StickState
    activity: Activity | null
    /** block the current activity happens in (a mine spot is reserved by targeting it) */
    targetId: string | null
    /** block it set off from on its current trip */
    fromId: string | null
    /** countdown for the current state (idle wait, transition length, shortest rest) */
    timer: number
    /** while resting at home: seconds until it waddles again */
    waddleTimer: number
    /** block ids still to travel through, next first. Empty = in the destination block. */
    path: string[]
    /** where to stand once in the destination block */
    targetX: number
    /** direction of the current transition, for picking the animation */
    dir: Dir | null
    /** which half of the transition is playing: exit (old block) or enter (new block) */
    phase: 'exit' | 'enter' | null
    /** index into TRANSITIONS[dir], picked at random when the transition starts */
    variant: number
    /** 0..1 */
    energy: number
    /** 0..1 progress toward the next item, while working */
    workProgress: number
    /** always-running clock (seconds) for looping animations */
    animTime: number
    buffs: Buff[]
}

/** Add a buff, or refresh it if one for the same stat is already active (no stacking). */
export function applyBuff(s: Stick, def: BuffDef) {
    const existing = s.buffs.find((b) => b.stat === def.stat)
    if (existing) {
        existing.mult = Math.max(existing.mult, def.mult)
        existing.remaining = Math.max(existing.remaining, def.duration)
        existing.ticking = false // a refresh waits for the next job, like a new buff
    } else s.buffs.push({ stat: def.stat, mult: def.mult, remaining: def.duration, ticking: false })
}

/** combined multiplier for a stat (1 = no buff) */
export function buffMult(s: Stick, stat: BuffDef['stat']) {
    return s.buffs.reduce((m, b) => (b.stat === stat ? m * b.mult : m), 1)
}

export const randomBetween = ([min, max]: [number, number]) => min + Math.random() * (max - min)
/** a random spot in a room, away from the edges */
export const randomX = () => randomBetween([0.2, 0.8])
export const randomIdleTime = () => randomBetween(IDLE_TIME)

export function createStick(homeId: string): Stick {
    return {
        id: crypto.randomUUID(),
        homeId,
        blockId: homeId,
        x: randomX(),
        y: 0,
        relaxRoll: 0,
        facing: Math.random() < 0.5 ? 1 : -1,
        state: 'idle',
        activity: null,
        targetId: null,
        fromId: null,
        timer: randomIdleTime(),
        waddleTimer: 0,
        path: [],
        targetX: 0.5,
        dir: null,
        phase: null,
        variant: 0,
        energy: 1,
        workProgress: 0,
        animTime: Math.random() * 10, // offset so sticks don't loop in lockstep
        buffs: []
    }
}
