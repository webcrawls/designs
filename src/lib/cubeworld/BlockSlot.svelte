<script lang="ts">
    import type { Snippet } from 'svelte'
    import Block from './Block.svelte'
    import type { BlockState, DragPayload } from './blocks'
    import type { Stick } from './sticks'
    import type { Game, Toast } from './game.svelte'

    let {
        game,
        block,
        pos,
        sticks = [],
        toasts = [],
        ontoastend,
        ondrop,
        info
    }: {
        game: Game
        block: BlockState | null
        pos: [number, number]
        sticks?: Stick[]
        toasts?: Toast[]
        ontoastend?: (id: string) => void
        ondrop: (payload: DragPayload) => void
        /** contents of the "?" menu */
        info?: Snippet
    } = $props()

    let hovering = $state(false)

    function ondragover(e: DragEvent) {
        if (block) return // occupied: not a drop target (move the block out first)
        e.preventDefault() // required to allow dropping
        if (e.dataTransfer) {
            e.dataTransfer.dropEffect = e.dataTransfer.effectAllowed === 'move' ? 'move' : 'copy'
        }
        hovering = true
    }

    function handleDrop(e: DragEvent) {
        e.preventDefault()
        hovering = false
        const raw = e.dataTransfer?.getData('text/plain')
        if (!raw) return
        try {
            const payload: DragPayload = JSON.parse(raw)
            if (payload.type) ondrop(payload)
        } catch {
            // not one of our blocks
        }
    }
</script>

<div
    class="block-slot"
    class:hovering
    class:filled={block}
    {ondragover}
    ondragleave={() => (hovering = false)}
    ondrop={handleDrop}
    role="gridcell"
    tabindex="-1"
>
    {#if block}
        <Block {game} {block} from={pos} {sticks} {toasts} {ontoastend} />
        {#if info}
            <!-- no box of its own: hovering the "?" or the menu (both inside) keeps the menu open -->
            <div class="info">
                <div class="info-button">?</div>
                <div class="info-menu">{@render info()}</div>
            </div>
        {/if}
    {/if}
</div>

<style>
    .block-slot {
        width: 100%;
        height: 100%;
        aspect-ratio: 1 / 1;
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

    /* top-right corner, inside the block's border; only while hovering the block */
    .info-button {
        position: absolute;
        top: 8px;
        right: 8px;
        z-index: 2;
        visibility: hidden;
        padding: 0 4px;
        border: 3px groove black;
        background: white;
        color: black;
        font-family: monospace;
        cursor: help;
    }

    .block-slot:hover .info-button {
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
</style>
