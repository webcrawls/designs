// Game logic only. Visuals (sprites, shop icons) live in views/index.ts.
import { exponential, type Scaling } from './scaling'

export type BlockType = 'room' | 'mine' | 'disco'

/** A temporary stat boost on a stick. */
export type BuffDef = { stat: 'minePayout'; mult: number; /** seconds */ duration: number }

/**
 * Event rooms (the dance floor, later others): after a cooldown it's 'ready', and the player starts it.
 * Up to `maxGuests` sticks join. They never drop work for it: they join when they next decide.
 */
export type EventDef = {
    /** seconds after an event (or after being placed) before it can be started again */
    cooldown: number
    /** seconds to wait for the first guest to arrive before giving up */
    gatherTimeout: number
    /** seconds it plays once the first guest is in place */
    duration: number
    maxGuests: number
    /** given to every guest who was there when it ended */
    buff: BuffDef
}

export type BlockDef = {
    name: string
    /** how many you get for free before paying */
    free: number
    /** price of the nth paid one (n = 0 for the first paid) */
    cost: Scaling
    /** coins paid out each cycle, per worker */
    payout?: number
    /** seconds per cycle */
    interval?: number
    /** max workers (mines). Tier 1 for now; upgrades will raise it. */
    maxWorkers?: number
    /** what working here is called, e.g. "Mining" (shown in the info menu) */
    workVerb?: string
    /** max residents (rooms) */
    capacity?: number
    /** seconds before a new resident spawns into a free spot */
    spawnDelay?: number
    event?: EventDef
}

export const BLOCK_TYPES: Record<BlockType, BlockDef> = {
    room: {
        name: 'Room',
        free: 1,
        cost: exponential(50, 1.15),
        capacity: 1,
        spawnDelay: 2
    },
    mine: {
        name: 'Mine',
        free: 1,
        cost: exponential(100, 1.15),
        payout: 10,
        interval: 1,
        maxWorkers: 3,
        workVerb: 'Mining'
    },
    disco: {
        name: 'Dance Floor',
        free: 0,
        cost: exponential(500, 1.5),
        event: {
            cooldown: 90,
            gatherTimeout: 30,
            duration: 20,
            maxGuests: 5,
            buff: { stat: 'minePayout', mult: 1.2, duration: 60 }
        }
    }
}

/** fraction of the purchase price you get back when selling */
export const SELL_RATIO = 0.5

export type EventPhase = 'cooldown' | 'ready' | 'gathering' | 'playing'

export type EventState = {
    phase: EventPhase
    /** countdown for cooldown / gathering / playing */
    timer: number
}

/** Per-instance state. Upgrades etc. live here. */
export type BlockState = {
    id: string
    type: BlockType
    level: number
    /** 0..1 progress toward the next payout (mines) or spawn (rooms) */
    progress: number
    /** what it was bought for (0 if free); sale price is based on this */
    paid: number
    /** event rooms only */
    event?: EventState
}

/** grid[row][col] = block id, or null if empty */
export type Grid = (string | null)[][]

/** What gets passed through drag-and-drop. `id`/`from` are set when moving a placed block. */
export type DragPayload = { type: BlockType; id?: string; from?: [number, number] }

export function createBlock(type: BlockType, paid = 0): BlockState {
    const def = BLOCK_TYPES[type]
    return {
        id: crypto.randomUUID(),
        type,
        level: 1,
        progress: 0,
        paid,
        event: def.event ? { phase: 'cooldown', timer: def.event.cooldown } : undefined
    }
}
