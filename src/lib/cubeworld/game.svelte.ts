import { BLOCK_TYPES, SELL_RATIO, createBlock, type BlockState, type BlockType, type DragPayload, type Grid } from './blocks'
import { applyBuff, buffMult, createStick, randomX, type Stick } from './sticks'
import type { EventDef } from './blocks'
import { cellsById, goIdle, updateStick } from './ai'

/** a floating text in a block, at horizontal position x (0..1) */
export type Toast = { id: string; blockId: string; x: number; text: string }

export class Game {
    grid = $state<Grid>(Array.from({ length: 4 }, () => Array(4).fill(null)))
    blocks = $state<Record<string, BlockState>>({})
    sticks = $state<Record<string, Stick>>({})
    toasts = $state<Toast[]>([])
    coins = $state(0)

    population = $derived(Object.keys(this.sticks).length)

    /** block id -> [row, col] */
    cells = $derived(cellsById(this.grid))

    /** sticks grouped by the block they're currently in */
    sticksByBlock = $derived.by(() => {
        const map: Record<string, Stick[]> = {}
        for (const stick of Object.values(this.sticks)) (map[stick.blockId] ??= []).push(stick)
        return map
    })

    toastsByBlock = $derived.by(() => {
        const map: Record<string, Toast[]> = {}
        for (const toast of this.toasts) (map[toast.blockId] ??= []).push(toast)
        return map
    })

    /** Show floating text in a block (e.g. above a stick). Removed by the view when it fades out. */
    toast(blockId: string, x: number, text: string) {
        this.toasts.push({ id: crypto.randomUUID(), blockId, x, text })
    }

    removeToast(id: string) {
        const i = this.toasts.findIndex((t) => t.id === id)
        if (i !== -1) this.toasts.splice(i, 1)
    }

    // ---------- shop ----------

    owned(type: BlockType) {
        return Object.values(this.blocks).filter((b) => b.type === type).length
    }

    freeLeft(type: BlockType) {
        return Math.max(0, BLOCK_TYPES[type].free - this.owned(type))
    }

    /** price of the next one (0 while free ones are left) */
    priceOf(type: BlockType) {
        if (this.freeLeft(type) > 0) return 0
        const def = BLOCK_TYPES[type]
        return def.cost(this.owned(type) - def.free)
    }

    canAfford(type: BlockType) {
        return this.coins >= this.priceOf(type)
    }

    /** Drop handler: create a new block, or move a placed one. */
    place(row: number, col: number, { type, id, from }: DragPayload) {
        if (this.grid[row][col]) return // occupied: move it out of the way first

        if (id && from) {
            // moving: clear origin, keep the same block (and its state + sticks inside)
            this.grid[from[0]][from[1]] = null
            this.grid[row][col] = id
        } else {
            // buying
            if (!this.canAfford(type)) return
            const price = this.priceOf(type)
            this.coins -= price
            const block = createBlock(type, price)
            this.blocks[block.id] = block
            this.grid[row][col] = block.id
        }
    }

    sellPrice(id: string) {
        return Math.floor((this.blocks[id]?.paid ?? 0) * SELL_RATIO)
    }

    /** Refund part of the price and remove it. Free ones become free again (freeLeft goes back up). */
    sell(id: string) {
        if (!this.blocks[id]) return
        this.coins += this.sellPrice(id)
        this.removeBlock(id)
    }

    removeBlock(id: string) {
        const cell = this.cells[id]
        if (cell) this.grid[cell[0]][cell[1]] = null
        delete this.blocks[id]
        this.toasts = this.toasts.filter((t) => t.blockId !== id) // never rendered again, so never removed
        for (const stick of Object.values(this.sticks)) {
            if (stick.homeId === id) delete this.sticks[stick.id] // homeless: gone
            else if (stick.blockId === id) {
                // visiting: sent home
                stick.blockId = stick.homeId
                stick.x = randomX()
                goIdle(stick)
            }
        }
    }

    residents(roomId: string) {
        return Object.values(this.sticks).filter((s) => s.homeId === roomId)
    }

    residentsOf(roomId: string) {
        return this.residents(roomId).length
    }

    /** "(x, y)" grid position of a block, 1-based, x = column */
    where(blockId: string | null) {
        const cell = blockId ? this.cells[blockId] : undefined
        return cell ? `(${cell[1] + 1}, ${cell[0] + 1})` : '(?)'
    }

    /** human-readable status, e.g. "Mining at (2, 1)" */
    describe(s: Stick) {
        const target = s.targetId ? this.blocks[s.targetId] : undefined
        const verb = (target && BLOCK_TYPES[target.type].workVerb) ?? 'Working'
        switch (s.state) {
            case 'working':
                return `${verb} at ${this.where(s.blockId)}`
            case 'resting':
                return 'Relaxing'
            case 'partying':
                return `Partying at ${this.where(s.blockId)}`
            case 'walking':
            case 'transition':
                if (s.activity === 'work') return `Heading to work at ${this.where(s.targetId)}`
                if (s.activity === 'rest') return 'Heading home'
                if (s.activity === 'visit') return `Heading to visit ${this.where(s.targetId)}`
                if (s.activity === 'party') return `Heading to the dance floor at ${this.where(s.targetId)}`
                return 'Wandering'
            case 'idle':
                return s.activity === 'visit' ? `Visiting ${this.where(s.blockId)}` : 'Idle'
        }
    }

    workersIn(blockId: string, max: number) {
        return (this.sticksByBlock[blockId] ?? []).filter((s) => s.state === 'working').slice(0, max)
    }

    tick(dt: number) {
        for (const block of Object.values(this.blocks)) {
            const def = BLOCK_TYPES[block.type]

            // mines: pay out every `interval` seconds, per worker; paused with no workers
            if (def.payout && def.interval) {
                const workers = this.workersIn(block.id, def.maxWorkers ?? Infinity)
                if (workers.length > 0) {
                    block.progress += dt / def.interval
                    const cycles = Math.floor(block.progress) // >1 if we were away (e.g. tab hidden)
                    if (cycles > 0) {
                        for (const s of workers) {
                            const earned = Math.round(cycles * def.payout * buffMult(s, 'minePayout'))
                            this.coins += earned
                            this.toast(block.id, s.x, `+${earned}`)
                        }
                        block.progress -= cycles
                    }
                }
            }

            if (block.event && def.event) this.tickEvent(block, def.event, dt)

            // rooms: spawn a resident into a free spot after `spawnDelay`
            if (def.capacity && def.spawnDelay) {
                if (this.residentsOf(block.id) >= def.capacity) {
                    block.progress = 0
                    continue
                }
                block.progress += dt / def.spawnDelay
                if (block.progress >= 1) {
                    const stick = createStick(block.id)
                    this.sticks[stick.id] = stick
                    block.progress = 0
                }
            }
        }

        for (const stick of Object.values(this.sticks)) {
            updateStick(stick, dt, this)
        }
    }

    // ---------- events (dance floor, ...) ----------

    /** cooldown -> ready (waits for the player: startEvent) -> gathering (waiting for the first guest) -> playing -> cooldown */
    tickEvent(block: BlockState, def: EventDef, dt: number) {
        const ev = block.event!
        switch (ev.phase) {
            case 'cooldown':
                ev.timer -= dt
                if (ev.timer <= 0) ev.phase = 'ready'
                break
            case 'gathering':
                if (this.sticksByBlock[block.id]?.some((s) => s.state === 'partying')) {
                    ev.phase = 'playing'
                    ev.timer = def.duration
                    break
                }
                ev.timer -= dt
                if (ev.timer <= 0) this.endEvent(block, def)
                break
            case 'playing':
                ev.timer -= dt
                if (ev.timer <= 0) this.endEvent(block, def)
                break
        }
    }

    /** the "start" button. Does nothing unless it's ready (or forced, for the dev control bar) */
    startEvent(block: BlockState, def = BLOCK_TYPES[block.type].event, force = false) {
        if (!def || !block.event) return
        if (block.event.phase !== 'ready' && !(force && block.event.phase === 'cooldown')) return
        block.event = { phase: 'gathering', timer: def.gatherTimeout }
        this.toast(block.id, 0.5, 'party time!')
    }

    /** dev: start every event room that isn't already running */
    startAllEvents() {
        for (const block of Object.values(this.blocks)) this.startEvent(block, undefined, true)
    }

    /** release everyone; guests who made it there get the buff (nobody has, if it timed out gathering) */
    endEvent(block: BlockState, def: EventDef) {
        for (const s of Object.values(this.sticks)) {
            if (s.targetId !== block.id || s.activity !== 'party') continue
            if (s.state === 'partying') {
                applyBuff(s, def.buff)
                this.toast(s.blockId, s.x, `+${Math.round((def.buff.mult - 1) * 100)}% mining`)
            }
            goIdle(s)
        }
        block.event = { phase: 'cooldown', timer: def.cooldown }
    }

    /** Starts the global loop. Returns a stop function. */
    start() {
        let last = performance.now()
        const loop = (now: number) => {
            raf = requestAnimationFrame(loop) // schedule first, so an error in tick() can't kill the loop
            const dt = (now - last) / 1000
            last = now
            this.tick(dt)
        }
        let raf = requestAnimationFrame(loop)
        return () => cancelAnimationFrame(raf)
    }
}
