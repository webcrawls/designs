import { BLOCK_TYPES, type BlockState, type Grid } from './blocks'
import { TRANSITIONS, transitionFor } from './anims'
import {
    REST_GAIN,
    TIRED,
    VISIT_TIME,
    WADDLE_DISTANCE,
    WALK_SPEED,
    WORK_DRAIN,
    randomBetween,
    randomIdleTime,
    randomX,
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
}

const DIRS: [Dir, number, number][] = [
    ['up', -1, 0],
    ['down', 1, 0],
    ['left', 0, -1],
    ['right', 0, 1]
]

// ---------- grid helpers ----------

/** block id -> [row, col] */
export function cellsById(grid: Grid): Record<string, Cell> {
    const cells: Record<string, Cell> = {}
    grid.forEach((row, r) => row.forEach((id, c) => id && (cells[id] = [r, c])))
    return cells
}

function neighbors(grid: Grid, [r, c]: Cell): string[] {
    return DIRS.map(([, dr, dc]) => grid[r + dr]?.[c + dc]).filter((id): id is string => !!id)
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
        const cell = w.cells[id]
        if (!cell) continue
        for (const n of neighbors(w.grid, cell)) {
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
 * - rest:  likes it more the more tired it is
 * - visit: a flat "social" urge
 * - idle:  a flat "meh" urge (waddles around)
 * Events (dance floor) beat all of these. Workers aren't interrupted: they join when they next decide.
 */
function decide(s: Stick, w: World) {
    const reachable = [...bfs(w, s.blockId).keys()]

    const event = joinableEvent(w, reachable)
    if (event) return head(s, 'party', event, w)

    const options: { score: number; go: () => void }[] = []

    if (s.energy < 1 && reachable.includes(s.homeId)) {
        options.push({ score: (1 - s.energy) * 1.5 + jitter(), go: () => head(s, 'rest', s.homeId, w) })
    }

    const mines = reachable.filter((id) => freeWorkSpots(w, id) > 0)
    if (s.energy > TIRED && mines.length) {
        options.push({ score: s.energy * 0.8 + jitter(), go: () => head(s, 'work', pick(mines), w) })
    }

    const rooms = reachable.filter((id) => id !== s.homeId && w.blocks[id]?.type === 'room')
    if (rooms.length) {
        options.push({ score: 0.4 + jitter(), go: () => head(s, 'visit', pick(rooms), w) })
    }

    options.push({ score: 0.3 + jitter(), go: () => waddle(s) })

    options.reduce((best, o) => (o.score > best.score ? o : best)).go()
}

/** set an activity and start walking to where it happens */
function head(s: Stick, activity: Activity, targetId: string, w: World) {
    s.activity = activity
    s.targetId = targetId
    travelTo(s, targetId, w)
}

/** shuffle a little to the left or right of where it stands */
function waddle(s: Stick) {
    s.activity = 'idle'
    s.targetId = s.blockId
    s.path = []
    s.targetX = Math.min(0.85, Math.max(0.15, s.x + (Math.random() * 2 - 1) * WADDLE_DISTANCE))
    s.state = 'walking'
}

/** called once a stick reaches its spot in the destination block */
function arrive(s: Stick) {
    switch (s.activity) {
        case 'work':
            if (s.blockId === s.targetId) return void (s.state = 'working')
            break
        case 'rest':
            if (s.blockId === s.homeId) return void (s.state = 'resting')
            break
        case 'party': // stays until the game ends the event
            if (s.blockId === s.targetId) return void (s.state = 'partying')
            break
        case 'visit':
            // hang out, then decide again (keeps activity so it reads as a visit)
            s.state = 'idle'
            s.timer = randomBetween(VISIT_TIME)
            return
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
    s.waypointX = null
}

/** Start walking to a block. Goes idle (and returns false) if it can't be reached. */
export function travelTo(s: Stick, targetId: string, w: World, targetX = randomX()) {
    const path = findPath(w, s.blockId, targetId)
    if (!path) {
        goIdle(s)
        return false
    }
    s.path = path
    s.targetX = targetX
    s.waypointX = null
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
            s.energy += REST_GAIN * dt
            if (s.energy >= 1) {
                s.energy = 1
                w.toast(s.blockId, s.x, 'energized')
                decide(s, w)
            }
            break
    }
}

function walk(s: Stick, dt: number, w: World) {
    const step = WALK_SPEED * dt

    // in the destination block: walk to the spot, then arrive
    if (s.path.length === 0) {
        if (moveToward(s, s.targetX, step)) arrive(s)
        return
    }

    const dir = nextDir(s, w)
    if (!dir) return repath(s, w) // blocks were moved apart

    // up/down: walk to the middle first, so wide transitions (helicopter) aren't clipped, then go
    if (dir === 'up' || dir === 'down') {
        s.waypointX ??= 0.5
        if (moveToward(s, s.waypointX, step)) {
            s.waypointX = null
            startTransition(s, dir)
        }
        return
    }
    // left/right: walk out through the edge
    if (moveToward(s, dir === 'left' ? 0 : 1, step)) startTransition(s, dir)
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

function nextDir(s: Stick, w: World) {
    const from = w.cells[s.blockId]
    const to = w.cells[s.path[0]]
    return from && to ? direction(from, to) : null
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
    s.variant = Math.floor(Math.random() * (TRANSITIONS[dir]?.length ?? 0))
    s.timer = transitionFor(dir, s.variant)?.exit?.duration ?? 0
}

function finishTransition(s: Stick, w: World) {
    // enter half done: carry on walking
    if (s.phase === 'enter') return endTransition(s)

    // exit half done. The world may have changed mid-transition
    if (nextDir(s, w) !== s.dir) {
        endTransition(s)
        return repath(s, w)
    }

    s.blockId = s.path.shift()!
    if (s.dir === 'left') s.x = 1 // come in from the opposite edge
    else if (s.dir === 'right') s.x = 0 // (up/down keep their x)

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
