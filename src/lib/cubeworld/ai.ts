import { BLOCK_TYPES, widthOf, type BlockState, type Grid } from './blocks'
import { pickVariant, relaxActivityFor, transitionFor } from './anims'
import {
    REST_GAIN,
    REST_RANGE,
    TIRED,
    REST_TIME,
    WADDLE_DISTANCE,
    WALK_SPEED,
    WORK_DRAIN,
    randomBetween,
    randomIdleTime,
    type Activity,
    type Dir,
    type Stick
} from './sticks'

export type Cell = [row: number, col: number]

/** Everything the AI can see. `Game` fits this shape. */
export type World = {
    grid: Grid
    cells: Record<string, Cell>
    blocks: Record<string, BlockState>
    sticks: Record<string, Stick>
    /** floating text in a block */
    toast(blockId: string, x: number, text: string): void
    /** is there anything for a worker to do here? (ore to refine, a ripe farm, ...) */
    hasWork(blockId: string): boolean
}

const DIRS: [Dir, number, number][] = [
    ['up', -1, 0],
    ['down', 1, 0],
    ['left', 0, -1],
    ['right', 0, 1]
]

// ---------- grid helpers ----------

/** block id -> [row, col] of its leftmost cell */
export function cellsById(grid: Grid): Record<string, Cell> {
    const cells: Record<string, Cell> = {}
    grid.forEach((row, r) => row.forEach((id, c) => id && (cells[id] ??= [r, c])))
    return cells
}

/** every cell a block covers, left to right (empty if it isn't placed) */
export function cellsOf(w: Pick<World, 'cells' | 'blocks'>, id: string): Cell[] {
    const cell = w.cells[id]
    const block = w.blocks[id]
    if (!cell || !block) return []
    return Array.from({ length: widthOf(block.type) }, (_, i): Cell => [cell[0], cell[1] + i])
}

/** width in cells of a placed block */
const blockWidth = (w: World, id: string) => (w.blocks[id] ? widthOf(w.blocks[id].type) : 1)

/** blocks sharing a side with this one */
function neighbors(w: World, id: string): string[] {
    const found = new Set<string>()
    for (const [r, c] of cellsOf(w, id)) {
        for (const [, dr, dc] of DIRS) {
            const n = w.grid[r + dr]?.[c + dc]
            if (n && n !== id) found.add(n)
        }
    }
    return [...found]
}

/** direction from one cell to an adjacent one, or null if not adjacent */
function direction(from: Cell, to: Cell): Dir | null {
    const dr = to[0] - from[0]
    const dc = to[1] - from[1]
    return DIRS.find(([, r, c]) => r === dr && c === dc)?.[0] ?? null
}

/** breadth-first search over placed blocks. Returns child -> parent for every reachable block. */
function bfs(w: World, startId: string) {
    const parent = new Map<string, string | null>([[startId, null]])
    const queue = [startId]
    while (queue.length) {
        const id = queue.shift()!
        for (const n of neighbors(w, id)) {
            if (!parent.has(n)) {
                parent.set(n, id)
                queue.push(n)
            }
        }
    }
    return parent
}

/** block ids to travel through (excluding the start), or null if unreachable */
export function findPath(w: World, fromId: string, toId: string) {
    const parent = bfs(w, fromId)
    if (!parent.has(toId)) return null
    const path: string[] = []
    for (let id = toId; id !== fromId; id = parent.get(id)!) path.unshift(id)
    return path
}

// ---------- queries ----------

function freeWorkSpots(w: World, blockId: string) {
    const block = w.blocks[blockId]
    const max = block ? (BLOCK_TYPES[block.type].maxWorkers ?? 0) : 0
    return max - claimed(w, blockId, 'work') // claimed = walking there or already working
}

/** sticks with this activity targeting this block */
function claimed(w: World, blockId: string, activity: Activity) {
    return Object.values(w.sticks).filter((s) => s.activity === activity && s.targetId === blockId).length
}

/** a block with a running event (gathering or playing) that still has room */
function joinableEvent(w: World, reachable: string[]) {
    return reachable.find((id) => {
        const block = w.blocks[id]
        const phase = block?.event?.phase
        if (phase !== 'gathering' && phase !== 'playing') return false
        return claimed(w, id, 'party') < (BLOCK_TYPES[block.type].event?.maxGuests ?? 0)
    })
}

const pick = <T>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]
const jitter = () => Math.random() * 0.5

// ---------- decisions ----------

/**
 * Score every possible activity and do the best one. Tweak the numbers to change personality:
 * - work:  likes it more the more energy it has
 *   (harvesting a ripe farm is a flat, high urge instead)
 * - rest:  likes it more the more tired it is. Always an option, so it's also what they do with no work;
 *   the 0.5 minimum gives a small chance to take a break while there is work
 * Events (dance floor) beat all of these. Workers aren't interrupted: they join when they next decide.
 */
export function decide(s: Stick, w: World) {
    const reachable = [...bfs(w, s.blockId).keys()]

    const event = joinableEvent(w, reachable)
    if (event) return head(s, 'party', event, w)

    const options: { score: number; go: () => void }[] = []

    // (goRest just idles if there's nowhere to rest)
    options.push({ score: Math.max(0.5, (1 - s.energy) * 1.5) + jitter(), go: () => goRest(s, w) })

    if (s.energy > TIRED) {
        const jobs = reachable.filter((id) => freeWorkSpots(w, id) > 0 && w.hasWork(id))
        const harvests = jobs.filter((id) => BLOCK_TYPES[w.blocks[id].type].grows)
        const shifts = jobs.filter((id) => !harvests.includes(id))
        if (harvests.length) {
            options.push({ score: 1 + jitter(), go: () => head(s, 'work', pick(harvests), w) })
        }
        if (shifts.length) {
            options.push({ score: s.energy * 0.8 + jitter(), go: () => head(s, 'work', pick(shifts), w) })
        }
    }

    options.reduce((best, o) => (o.score > best.score ? o : best)).go()
}

/** set an activity and start walking to where it happens */
function head(s: Stick, activity: Activity, targetId: string, w: World) {
    s.activity = activity
    s.targetId = targetId
    s.fromId = s.blockId
    travelTo(s, targetId, w)
}

/** where a stick can rest: home, or a relaxing block nearby (a lake) that isn't full */
function restSpots(s: Stick, w: World, reachable: string[]) {
    return reachable.filter((id) => {
        if (id === s.homeId) return true
        const relax = w.blocks[id] && BLOCK_TYPES[w.blocks[id].type].relax
        if (!relax || claimed(w, id, 'rest') >= relax.max) return false // claimed = on the way or already there
        return (findPath(w, s.blockId, id)?.length ?? Infinity) <= REST_RANGE
    })
}

/** go to a random rest spot and stay until full (idles if there's nowhere to go) */
export function goRest(s: Stick, w: World) {
    const spots = restSpots(s, w, [...bfs(w, s.blockId).keys()])
    if (spots.length) head(s, 'rest', pick(spots), w)
    else goIdle(s)
}

/** how far left/right sticks stand in a block, in cells */
function standingRange(w: World, id: string, margin: number): [min: number, max: number] {
    const width = blockWidth(w, id)
    const relax = w.blocks[id] && BLOCK_TYPES[w.blocks[id].type].relax
    return relax ? [width * (0.5 - relax.spreadX), width * (0.5 + relax.spreadX)] : [margin, width - margin]
}

/** while resting: now and then, shuffle a little to the left or right */
function waddle(s: Stick, dt: number, w: World) {
    if (!moveToward(s, s.targetX, WALK_SPEED * dt)) return // still shuffling
    s.waddleTimer -= dt
    if (s.waddleTimer > 0) return
    s.waddleTimer = randomIdleTime()
    const [min, max] = standingRange(w, s.blockId, 0.15)
    s.targetX = Math.min(max, Math.max(min, s.x + (Math.random() * 2 - 1) * WADDLE_DISTANCE))
}

/** called once a stick reaches its spot in the destination block */
function arrive(s: Stick, w: World) {
    switch (s.activity) {
        case 'work':
            if (s.blockId === s.targetId) {
                s.state = 'working'
                s.workProgress = 0
                return
            }
            break
        case 'rest':
            if (s.blockId === s.targetId) {
                s.state = 'resting'
                s.timer = randomBetween(relaxActivityFor(w.blocks[s.blockId].type, s.relaxRoll)?.time ?? REST_TIME)
                s.waddleTimer = randomIdleTime()
                return
            }
            break
        case 'party': // stays until the game ends the event
            if (s.blockId === s.targetId) return void (s.state = 'partying')
            break
    }
    goIdle(s)
}

// ---------- state machine ----------

/** stand around, then decide. Clears the current activity (and any mine reservation). */
export function goIdle(s: Stick) {
    s.state = 'idle'
    s.activity = null
    s.targetId = null
    s.timer = randomIdleTime()
    s.path = []
    s.dir = null
    s.phase = null
}

/** Start walking to a block. Goes idle (and returns false) if it can't be reached. */
export function travelTo(s: Stick, targetId: string, w: World, targetX = randomBetween(standingRange(w, targetId, 0.2))) {
    const path = findPath(w, s.blockId, targetId)
    if (!path) {
        goIdle(s)
        return false
    }
    s.path = path
    s.targetX = targetX
    s.y = randomBetween([-1, 1])
    s.relaxRoll = Math.random()
    s.state = 'walking'
    return true
}

export function updateStick(s: Stick, dt: number, w: World) {
    s.animTime += dt

    // buffs start counting down once the stick is on the job (see Buff)
    for (const b of s.buffs) {
        if (s.state === 'working') b.ticking = true
        if (b.ticking) b.remaining -= dt
    }
    if (s.buffs.some((b) => b.remaining <= 0)) s.buffs = s.buffs.filter((b) => b.remaining > 0)

    switch (s.state) {
        case 'partying': {
            // safety net: if the event is gone/over without us being released, move on
            const phase = s.targetId ? w.blocks[s.targetId]?.event?.phase : undefined
            if (phase !== 'gathering' && phase !== 'playing') goIdle(s)
            break
        }
        case 'idle':
            s.timer -= dt
            if (s.timer <= 0) decide(s, w)
            break
        case 'walking':
            walk(s, dt, w)
            break
        case 'transition':
            s.timer -= dt
            if (s.timer <= 0) finishTransition(s, w)
            break
        case 'working':
            s.energy -= WORK_DRAIN * dt
            if (s.energy <= TIRED) {
                s.energy = TIRED
                w.toast(s.blockId, s.x, 'tired')
                decide(s, w)
            }
            break
        case 'resting':
            if (s.energy < 1) {
                s.energy = Math.min(1, s.energy + REST_GAIN * dt)
                if (s.energy === 1) w.toast(s.blockId, s.x, 'energized')
            }
            s.timer -= dt
            // at home: waddle. Elsewhere the block has its own animations (RELAX_ACTIVITIES)
            if (s.blockId === s.homeId) waddle(s, dt, w)
            if (s.energy === 1 && s.timer <= 0) decide(s, w)
            break
    }
}

function walk(s: Stick, dt: number, w: World) {
    const step = WALK_SPEED * dt

    // in the destination block: walk to the spot, then arrive
    if (s.path.length === 0) {
        if (moveToward(s, s.targetX, step)) arrive(s, w)
        return
    }

    const crossing = nextCrossing(s, w)
    if (!crossing) return repath(s, w) // blocks were moved apart
    if (moveToward(s, crossing.exitX, step)) startTransition(s, crossing.dir)
}

/** returns true once arrived */
function moveToward(s: Stick, x: number, step: number) {
    const d = x - s.x
    if (d !== 0) s.facing = d > 0 ? 1 : -1
    if (Math.abs(d) <= step) {
        s.x = x
        return true
    }
    s.x += Math.sign(d) * step
    return false
}

/** where to leave this block and come into the next */
type Crossing = { dir: Dir; exitX: number; enterX: number }

/** How to get to the next block on the path. Wide blocks can touch in several cells: takes the nearest. */
function nextCrossing(s: Stick, w: World): Crossing | null {
    const nextId = s.path[0]
    const from = cellsOf(w, s.blockId)
    const to = cellsOf(w, nextId)
    let best: Crossing | null = null
    for (let i = 0; i < from.length; i++) {
        for (let j = 0; j < to.length; j++) {
            const dir = direction(from[i], to[j])
            if (!dir) continue
            let crossing: Crossing
            // left/right: walk out through the edge, come in from the opposite one
            if (dir === 'left') crossing = { dir, exitX: 0, enterX: to.length }
            else if (dir === 'right') crossing = { dir, exitX: from.length, enterX: 0 }
            // up/down: from the middle of a cell, so wide transitions (helicopter) aren't clipped
            else crossing = { dir, exitX: i + 0.5, enterX: j + 0.5 }
            if (!best || Math.abs(crossing.exitX - s.x) < Math.abs(best.exitX - s.x)) best = crossing
        }
    }
    return best
}

function repath(s: Stick, w: World) {
    const dest = s.path.at(-1)
    if (dest) travelTo(s, dest, w, s.targetX)
    else goIdle(s)
}

/** pick a random variant for this direction and play its exit half */
function startTransition(s: Stick, dir: Dir) {
    s.state = 'transition'
    s.dir = dir
    s.phase = 'exit'
    s.variant = pickVariant(dir)
    s.timer = transitionFor(dir, s.variant)?.exit?.duration ?? 0
}

function finishTransition(s: Stick, w: World) {
    // enter half done: carry on walking
    if (s.phase === 'enter') return endTransition(s)

    // exit half done. The world may have changed mid-transition
    const crossing = nextCrossing(s, w)
    if (!crossing || crossing.dir !== s.dir) {
        endTransition(s)
        return repath(s, w)
    }

    s.blockId = s.path.shift()!
    s.x = crossing.enterX

    const enter = s.dir && transitionFor(s.dir, s.variant)?.enter
    if (enter) {
        s.phase = 'enter'
        s.timer = enter.duration
    } else endTransition(s)
}

function endTransition(s: Stick) {
    s.dir = null
    s.phase = null
    s.state = 'walking'
}
