<script lang="ts">
    import type { Snippet } from 'svelte'
    import Block from './Block.svelte'
    import figureIcon from '#lib/cubeworld/assets/icon-figure.png'
    import { widthOf, type BlockState } from './blocks'
    import { BLOCK_VIEWS } from './views'
    import type { Stick } from './sticks'
    import type { Game, Toast } from './game.svelte'

    let {
        game,
        block,
        pos,
        sticks = [],
        toasts = [],
        ontoastend,
        info
    }: {
        game: Game
        block: BlockState | null
        pos: [number, number]
        sticks?: Stick[]
        toasts?: Toast[]
        ontoastend?: (id: string) => void
        /** contents of the "?" menu */
        info?: Snippet
    } = $props()

    /** in cells */
    let width = $derived(block ? widthOf(block.type) : 1)
    /** would the dragged block land (partly) on this slot? */
    let hovering = $derived(game.dragOver?.some(([r, c]) => r === pos[0] && c === pos[1]) ?? false)
    /** would the dragged block's own output suffer or gain here? */
    let effect = $derived(hovering ? game.landingEffect() : null)
    let problems = $derived(block ? game.problems(block.id) : [])
    /** is someone passing through: not coming here, and not leaving here? (only for blocks that ask for the badge) */
    let passing = $derived(
        !!block &&
            !!BLOCK_VIEWS[block.type].passingBadge &&
            sticks.some((s) => s.targetId && s.targetId !== block.id && s.fromId !== block.id)
    )

    function ondragover(e: DragEvent & { currentTarget: HTMLElement }) {
        if (!game.dragging) return // not one of our blocks
        // occupied: not a drop target. Except a wide block over itself, so it can shift over by one
        if (block && !(width > 1 && block.id === game.dragging.id)) return

        const box = e.currentTarget.getBoundingClientRect()
        const cellInSlot = Math.min(width - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * width)))
        const cells = game.footprint(pos[0], pos[1] + cellInSlot)

        // fires constantly, so only update when it would land somewhere else
        const now = game.dragOver?.[0]
        if (now?.[0] !== cells?.[0][0] || now?.[1] !== cells?.[0][1]) game.dragOver = cells
        if (!cells) return // doesn't fit here

        e.preventDefault() // required to allow dropping
        if (e.dataTransfer) {
            e.dataTransfer.dropEffect = e.dataTransfer.effectAllowed === 'move' ? 'move' : 'copy'
        }
    }

    function ondrop(e: DragEvent) {
        e.preventDefault()
        const { dragging, dragOver } = game
        game.endDrag() // a moved block is re-created in its new slot, so its own dragend may never fire
        if (dragging && dragOver) game.place(dragging, dragOver)
    }
</script>

<div
    class="block-slot"
    class:hovering
    class:hurt={effect === 'hurt'}
    class:help={effect === 'help'}
    class:filled={block}
    style:grid-row={pos[0] + 1}
    style:grid-column="{pos[1] + 1} / span {width}"
    {ondragover}
    ondragleave={() => (game.dragOver = null)}
    {ondrop}
    role="gridcell"
    tabindex="-1"
>
    {#if block}
        <Block {game} {block} {sticks} {toasts} {ontoastend} />
        {#if info}
            <!-- no box of its own: hovering a badge or the menu (all inside) keeps the menu open -->
            <div class="info">
                <div class="badges">
                    {#if passing}
                        <div class="badge figure"><img src={figureIcon} alt="Someone passing through" draggable="false" /></div>
                    {/if}
                    {#if problems.length}<div class="badge problem">!</div>{/if}
                    <div class="badge help">?</div>
                </div>
                <div class="info-menu">{@render info()}</div>
            </div>
        {/if}
    {/if}
</div>

<style>
    .block-slot {
        width: 100%;
        height: 100%;
        display: grid;
        place-items: center;
        border: 2px dashed rgba(0, 0, 0, 0.3);
        position: relative;
    }

    /* lift the hovered slot so its menu draws over neighbouring slots */
    .block-slot:hover {
        z-index: 5;
    }

    .info {
        display: contents;
    }

    /* top-right corner, inside the block's border */
    .badges {
        position: absolute;
        top: 8px;
        right: 8px;
        z-index: 2;
        display: flex;
        gap: 2px;
    }

    .badge {
        padding: 0 4px;
        border: 3px groove black;
        background: white;
        color: black;
        font-family: monospace;
        cursor: help;
    }

    .badge.figure {
        display: grid;
        place-items: center;
        padding: 0 1px;
    }

    .badge.figure img {
        width: 12px;
        height: 12px;
        image-rendering: pixelated;
    }

    /* always visible */
    .badge.problem {
        border-color: red;
        color: red;
    }

    /* only while hovering the block */
    .badge.help {
        visibility: hidden;
    }

    .block-slot:hover .badge.help {
        visibility: visible;
    }

    /* to the right of the block, top-aligned. The padding bridges the gap from the "?" */
    .info-menu {
        position: absolute;
        top: 0;
        left: calc(100% - 12px);
        padding-left: 12px;
        z-index: 3;
        display: none;
    }

    .info:hover .info-menu {
        display: block;
    }

    .block-slot.filled {
        border-color: transparent;
    }

    .block-slot.hovering {
        background-color: rgba(255, 255, 255, 0.3);
        border-color: black;
    }

    /* 2px border + 2px shadow, to match the 4px on affected blocks (Block.svelte) */
    .block-slot.hurt {
        border: 2px solid red;
        box-shadow: inset 0 0 0 2px red;
    }

    .block-slot.help {
        border: 2px solid limegreen;
        box-shadow: inset 0 0 0 2px limegreen;
    }
</style>
