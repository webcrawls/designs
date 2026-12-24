import {
    BLOCK_TYPES,
    GRID_COST,
    GRID_START,
    SELL_RATIO,
    createBlock,
    widthOf,
    type BlockState,
    type BlockType,
    type DragPayload,
    type EventDef,
    type Grid,
    type SynergyDef
} from './blocks'
import { ITEM_TYPES, type ItemType } from './items'
import { applyBuff, buffMult, createStick, randomX, type Stick } from './sticks'
import { cellsById, cellsOf, decide, goIdle, goRest, updateStick, type Cell } from './ai'

/** are any cells of two blocks close enough for a synergy? */
const inReach = (a: Cell[], b: Cell[], reach: SynergyDef['reach']) =>
    a.some(([r1, c1]) =>
        b.some(([r2, c2]) => {
            const dr = Math.abs(r1 - r2)
            const dc = Math.abs(c1 - c2)
            return reach === 'touching' ? dr + dc === 1 : Math.max(dr, dc) <= reach
        })
    )

const combinedMult = (synergies: { mult: number; count: number }[]) =>
    synergies.reduce((m, syn) => m * syn.mult ** syn.count, 1)

/** a floating text in a block, at horizontal position x (0..1) */
export type Toast = { id: string; blockId: string; x: number; text: string }

export class Game {
    grid = $state<Grid>(Array.from({ length: GRID_START }, () => Array(GRID_START).fill(null)))
    blocks = $state<Record<string, BlockState>>({})
    sticks = $state<Record<string, Stick>>({})
    toasts = $state<Toast[]>([])
    coins = $state(0)
    /** the shared inventory. An item is missing until the first one is made. */
    items = $state<Partial<Record<ItemType, number>>>({})

    /** the block being dragged, and the cells it would land on (null = not over a spot where it fits) */
    dragging = $state<DragPayload | null>(null)
    dragOver = $state<Cell[] | null>(null)

    population = $derived(Object.keys(this.sticks).length)

    /** worker spots in blocks that have work right now; a spot is taken from the moment a stick sets off for it */
    workSpots = $derived.by(() => {
        const open = Object.values(this.blocks).filter((b) => BLOCK_TYPES[b.type].maxWorkers && this.hasWork(b.id))
        const ids = new Set(open.map((b) => b.id))
        return {
            taken: Object.values(this.sticks).filter((s) => s.activity === 'work' && s.targetId && ids.has(s.targetId)).length,
            total: open.reduce((sum, b) => sum + (BLOCK_TYPES[b.type].maxWorkers ?? 0), 0)
        }
    })

    /** block id -> [row, col] of its leftmost cell (see cellsOf for all of them) */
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

    // ---------- inventory ----------

    count(item: ItemType) {
        return this.items[item] ?? 0
    }

    addItem(item: ItemType, amount: number) {
        this.items[item] = this.count(item) + amount
    }

    sellItem(item: ItemType, amount: number) {
        if (amount <= 0 || this.count(item) < amount) return
        this.addItem(item, -amount)
        this.coins += amount * ITEM_TYPES[item].price
    }

    // ---------- grid ----------

    gridPrice() {
        return GRID_COST(this.grid.length - GRID_START)
    }

    /** one size up: a new column on the right and a new row at the bottom, so nothing moves */
    upgradeGrid() {
        const price = this.gridPrice()
        if (this.coins < price) return
        this.coins -= price
        for (const row of this.grid) row.push(null)
        this.grid.push(Array(this.grid[0].length).fill(null))
    }

    // ---------- synergies ----------

    /**
     * The synergies affecting a block of this type on these cells, with how many nearby blocks cause each.
     * `id`: the block itself, if it's already placed (so it isn't its own neighbour).
     */
    synergiesAt(type: BlockType, cells: Cell[], id?: string) {
        return (BLOCK_TYPES[type].synergies ?? [])
            .map((syn) => {
                const count = Object.values(this.blocks).filter(
                    (b) => b.id !== id && b.type === syn.near && inReach(cells, cellsOf(this, b.id), syn.reach)
                ).length
                return { ...syn, count }
            })
            .filter((syn) => syn.count > 0)
    }

    /** the synergies currently affecting a placed block */
    activeSynergies(id: string) {
        const block = this.blocks[id]
        return block ? this.synergiesAt(block.type, cellsOf(this, id), id) : []
    }

    /** all active synergies on a block combined (1 = none) */
    synergyMult(id: string) {
        return combinedMult(this.activeSynergies(id))
    }

    /** what the dragged block's own output would get from its neighbours where it's hovering (all combined) */
    landingEffect(): 'hurt' | 'help' | null {
        const { dragging, dragOver } = this
        if (!dragging || !dragOver) return null
        const mult = combinedMult(this.synergiesAt(dragging.type, dragOver, dragging.id))
        return mult < 1 ? 'hurt' : mult > 1 ? 'help' : null
    }

    /** what a farm yields when harvested, after synergies */
    yieldOf(id: string) {
        const grows = this.blocks[id] && BLOCK_TYPES[this.blocks[id].type].grows
        if (!grows) return 0
        return Math.max(1, Math.round(grows.amount * this.synergyMult(id)))
    }

    /** what dropping the dragged block where it's hovering would do to this block's output */
    dragEffect(id: string): 'hurt' | 'help' | null {
        const { dragging, dragOver } = this
        const block = this.blocks[id]
        if (!block || !dragging || !dragOver || dragging.id === id) return null
        const syn = BLOCK_TYPES[block.type].synergies?.find(
            (syn) => syn.near === dragging.type && inReach(cellsOf(this, id), dragOver, syn.reach)
        )
        if (!syn) return null
        return syn.mult < 1 ? 'hurt' : 'help'
    }

    // ---------- dragging ----------

    /**
     * The cells the dragged block would take up with the cursor over this cell, or null if it doesn't fit.
     * Wide blocks keep the held cell under the cursor if they can, otherwise they shift sideways to fit.
     */
    footprint(row: number, col: number): Cell[] | null {
        const { dragging } = this
        if (!dragging) return null
        const width = widthOf(dragging.type)
        const starts = [col - (dragging.grab ?? 0), ...Array.from({ length: width }, (_, i) => col - i)]
        for (const start of starts) {
            const cells = Array.from({ length: width }, (_, i): Cell => [row, start + i])
            if (this.fits(cells, dragging.id)) return cells
        }
        return null
    }

    /** are these cells all on the grid, and empty (or taken by the block being moved itself)? */
    fits(cells: Cell[], id?: string) {
        return cells.every(([r, c]) => {
            const there = this.grid[r]?.[c]
            return there === null || (there !== undefined && there === id)
        })
    }

    endDrag() {
        this.dragging = null
        this.dragOver = null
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

    /** Drop handler: create a new block, or move a placed one, onto these cells. */
    place({ type, id }: DragPayload, cells: Cell[]) {
        if (!this.fits(cells, id)) return

        if (id) {
            // moving: clear origin, keep the same block (and its state + sticks inside)
            if (!this.blocks[id]) return
            for (const [r, c] of cellsOf(this, id)) this.grid[r][c] = null
            for (const [r, c] of cells) this.grid[r][c] = id
        } else {
            // buying
            if (!this.canAfford(type)) return
            const price = this.priceOf(type)
            this.coins -= price
            const block = createBlock(type, price)
            this.blocks[block.id] = block
            for (const [r, c] of cells) this.grid[r][c] = block.id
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
        for (const [r, c] of cellsOf(this, id)) this.grid[r][c] = null
        delete this.blocks[id]
        this.toasts = this.toasts.filter((t) => t.blockId !== id) // never rendered again, so never removed
        for (const stick of Object.values(this.sticks)) {
            if (stick.homeId === id) delete this.sticks[stick.id] // homeless: gone
            else if (stick.blockId === id) {
                // lives elsewhere: sent home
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
                return s.blockId === s.homeId ? 'Relaxing' : `Relaxing at ${this.where(s.blockId)}`
            case 'partying':
                return `Partying at ${this.where(s.blockId)}`
            case 'walking':
            case 'transition':
                if (s.activity === 'work') return `Heading to work at ${this.where(s.targetId)}`
                if (s.activity === 'rest') {
                    return s.targetId === s.homeId ? 'Heading home' : `Heading to relax at ${this.where(s.targetId)}`
                }
                if (s.activity === 'party') return `Heading to the dance floor at ${this.where(s.targetId)}`
                return 'Wandering'
            case 'idle':
                return 'Idle'
        }
    }

    // ---------- production ----------

    /** enough in the inventory for a worker here to make something? (always true for mines) */
    hasInputs(blockId: string) {
        const block = this.blocks[blockId]
        const uses = block && BLOCK_TYPES[block.type].consumes
        return !uses || this.count(uses.item) >= uses.amount
    }

    isRipe(blockId: string) {
        const block = this.blocks[blockId]
        return !!block && !!BLOCK_TYPES[block.type].grows && block.progress >= 1
    }

    /** is there anything for a worker to do here? */
    hasWork(blockId: string) {
        const block = this.blocks[blockId]
        if (!block) return false
        return BLOCK_TYPES[block.type].grows ? this.isRipe(blockId) : this.hasInputs(blockId)
    }

    /** things wrong with a block that the player could fix (shown as a red "!") */
    problems(blockId: string): string[] {
        const block = this.blocks[blockId]
        if (!block) return []
        const def = BLOCK_TYPES[block.type]
        const problems: string[] = []
        if (def.consumes && !this.hasInputs(blockId)) problems.push(`Out of ${ITEM_TYPES[def.consumes.item].name}!`)
        // only while it's running: an empty dance floor between parties is fine
        if (def.event && (block.event?.phase === 'gathering' || block.event?.phase === 'playing')) {
            const guests = (this.sticksByBlock[blockId] ?? []).filter((s) => s.state === 'partying').length
            if (guests < def.event.maxGuests) problems.push('Not at max capacity')
        }
        return problems
    }

    /** advance one working stick. More workers = more output; a workSpeed buff makes it faster. */
    work(s: Stick, dt: number) {
        const block = this.blocks[s.blockId]
        const def = block && BLOCK_TYPES[block.type]
        if (!def?.interval) return
        if (!this.hasWork(block.id)) return decide(s, this) // ran out: leave right away

        const speed = buffMult(s, 'workSpeed')
        if (def.grows) {
            // farms: one harvest, then home to rest (synergies change the yield, not the speed)
            s.workProgress += (dt / def.interval) * speed
            if (s.workProgress < 1) return
            const amount = this.yieldOf(block.id)
            this.addItem(def.grows.item, amount)
            this.toast(block.id, s.x, `+${amount} ${ITEM_TYPES[def.grows.item].name.toLowerCase()}`)
            block.progress = 0
            s.energy = Math.max(0, s.energy - def.grows.effort)
            return goRest(s, this)
        }
        if (!def.produces) return

        s.workProgress += (dt / def.interval) * speed * this.synergyMult(block.id)
        let cycles = Math.floor(s.workProgress) // >1 if we were away (e.g. tab hidden)
        s.workProgress -= cycles

        if (def.consumes) {
            const { item, amount } = def.consumes
            cycles = Math.min(cycles, Math.floor(this.count(item) / amount))
            if (cycles > 0) this.addItem(item, -cycles * amount)
        }
        if (cycles > 0) {
            const { item, amount } = def.produces
            this.addItem(item, cycles * amount)
            this.toast(block.id, s.x, `+${cycles * amount} ${ITEM_TYPES[item].name.toLowerCase()}`)
        }
    }

    tick(dt: number) {
        for (const block of Object.values(this.blocks)) {
            const def = BLOCK_TYPES[block.type]

            // farms: grow until ripe, then wait to be collected
            if (def.grows) block.progress = Math.min(1, block.progress + dt / def.grows.time)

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
            if (stick.state === 'working') this.work(stick, dt)
            updateStick(stick, dt, this)
        }
    }

    // ---------- events (dance floor, ...) ----------

    /**
     * ready (waits for the player: startEvent) -> gathering (waiting for the first guest) -> playing -> cooldown -> ready.
     * If nobody shows up, gathering goes straight back to ready.
     */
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
                this.toast(s.blockId, s.x, `+${Math.round((def.buff.mult - 1) * 100)}% work speed`)
            }
            goIdle(s)
        }
        // nobody showed up: no cooldown, it can be started again right away
        const played = block.event?.phase === 'playing'
        block.event = played ? { phase: 'cooldown', timer: def.cooldown } : { phase: 'ready', timer: 0 }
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
