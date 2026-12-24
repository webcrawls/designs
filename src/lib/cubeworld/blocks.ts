// Game logic only. Visuals (sprites, shop icons) live in views/index.ts.
import type { ItemStack } from './items'
import { exponential, type Scaling } from './scaling'

export type BlockType = 'room' | 'farm' | 'mine' | 'factory' | 'lake' | 'disco'

/** A temporary stat boost on a stick. */
export type BuffDef = { stat: 'workSpeed'; mult: number; /** seconds */ duration: number }

/**
 * How nearby blocks change this one's output (farms: yield, worked blocks: speed).
 * `reach`: 'touching' = sharing a side; 1 = also diagonals (a 3x3 square); 2 = 5x5, etc.
 * Applies once per nearby block of that type, so two mines hurt a farm twice.
 */
export type SynergyDef = { near: BlockType; reach: 'touching' | number; mult: number }

/**
 * Event rooms (the dance floor, later others): the player starts it when 'ready'; it cools down after playing.
 * Up to `maxGuests` sticks join. They never drop work for it: they join when they next decide.
 */
export type EventDef = {
    /** seconds after an event before it can be started again (skipped if nobody showed up) */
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
    /** how many cells wide (default 1) */
    width?: number
    /**
     * Sticks nearby may rest here instead of at home. They pick a random spot around the middle:
     * up to `spreadX` to either side and `spreadY` up or down, as fractions of the art's width and height.
     * `max`: how many can rest here at once (passing through doesn't count).
     */
    relax?: { max: number; spreadX: number; spreadY: number }
    /** worked blocks: each worker makes this every `interval` seconds */
    produces?: ItemStack
    /** worked blocks: used up each time a worker makes something. Nobody works here without it. */
    consumes?: ItemStack
    /** seconds per worker cycle */
    interval?: number
    /** max workers. Tier 1 for now; upgrades will raise it. */
    maxWorkers?: number
    /**
     * Grows by itself over `time` seconds, then waits for a worker to harvest it (which takes `interval`).
     * Harvesting costs `effort` energy (0..1), and the worker heads home to rest afterwards.
     */
    grows?: ItemStack & { time: number; effort: number }
    /** how nearby blocks change this one's output */
    synergies?: SynergyDef[]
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
    farm: {
        name: 'Farm',
        free: 1,
        cost: exponential(75, 1.15),
        grows: { item: 'wheat', amount: 10, time: 20, effort: 0.5 },
        interval: 2,
        maxWorkers: 1,
        workVerb: 'Harvesting',
        synergies: [
            { near: 'mine', reach: 1, mult: 0.75 },
            { near: 'factory', reach: 1, mult: 0.5 },
            { near: 'lake', reach: 'touching', mult: 1.5 }
        ]
    },
    mine: {
        name: 'Mine',
        free: 0,
        cost: exponential(100, 1.15),
        produces: { item: 'ore', amount: 1 },
        interval: 1,
        maxWorkers: 3,
        workVerb: 'Mining',
        synergies: [{ near: 'lake', reach: 'touching', mult: 0.75 }]
    },
    factory: {
        name: 'Factory',
        free: 0,
        cost: exponential(1000, 1.3),
        consumes: { item: 'ore', amount: 2 },
        produces: { item: 'ingot', amount: 1 },
        interval: 1,
        maxWorkers: 3,
        workVerb: 'Refining'
    },
    // makes nothing itself: it's here for what it does to its neighbours (see their synergies)
    lake: {
        name: 'Lake',
        free: 0,
        cost: exponential(300, 1.3),
        width: 2,
        relax: { max: 5, spreadX: 0.27, spreadY: 0.04 }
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
            buff: { stat: 'workSpeed', mult: 1.2, duration: 60 }
        }
    }
}

/** how many cells wide a block type is */
export const widthOf = (type: BlockType) => BLOCK_TYPES[type].width ?? 1

/** the grid is square and starts at this size */
export const GRID_START = 2
/**
 * Price of the nth grid upgrade. Each one goes up a full size for now (2x2 -> 3x3 -> 4x4).
 * Idea for later: alternate adding a column and a row (2x2 -> 3x2 -> 3x3) for smaller, more frequent upgrades.
 */
export const GRID_COST: Scaling = exponential(500, 5)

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
    /** 0..1 progress toward the next resident (rooms) or being ripe (farms) */
    progress: number
    /** what it was bought for (0 if free); sale price is based on this */
    paid: number
    /** event rooms only */
    event?: EventState
}

/** grid[row][col] = block id, or null if empty. A wide block's id is in every cell it covers. */
export type Grid = (string | null)[][]

/** The block being dragged. `id` is set when moving a placed one. */
export type DragPayload = {
    type: BlockType
    id?: string
    /** wide blocks: which of its cells is held (0 = leftmost); that one stays under the cursor */
    grab?: number
}

export function createBlock(type: BlockType, paid = 0): BlockState {
    const def = BLOCK_TYPES[type]
    return {
        id: crypto.randomUUID(),
        type,
        level: 1,
        progress: 0,
        paid,
        event: def.event ? { phase: 'ready', timer: 0 } : undefined
    }
}
