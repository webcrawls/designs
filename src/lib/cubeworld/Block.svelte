<script lang="ts">
    // Shell shared by every placed block: frame, dragging, clipping, sticks, floating text.
    // What the block looks like comes from its type's view (views/index.ts).
    import type { BlockState, DragPayload } from './blocks'
    import StickView from './Stick.svelte'
    import FloatingText from './FloatingText.svelte'
    import { BLOCK_VIEWS } from './views'
    import type { Stick } from './sticks'
    import type { Game, Toast } from './game.svelte'

    let {
        game,
        block,
        from,
        sticks = [],
        toasts = [],
        ontoastend
    }: {
        game: Game
        block: BlockState
        /** [row, col] in the grid */
        from: [number, number]
        sticks?: Stick[]
        toasts?: Toast[]
        ontoastend?: (id: string) => void
    } = $props()

    let view = $derived(BLOCK_VIEWS[block.type])

    function ondragstart(e: DragEvent) {
        if (!e.dataTransfer) return
        const payload: DragPayload = { type: block.type, id: block.id, from }
        e.dataTransfer.setData('text/plain', JSON.stringify(payload))
        e.dataTransfer.effectAllowed = 'move'
    }
</script>

<div class='block' draggable='true' role='button' tabindex='0' {ondragstart}>
    <view.component {game} {block} {sticks} />
    {#each sticks as stick (stick.id)}
        {#if view.showStick?.(stick) ?? true}
            <StickView {stick} blockType={block.type} />
        {/if}
    {/each}
    {#each toasts as toast (toast.id)}
        <div class="toast" style:left="{toast.x * 100}%">
            <FloatingText text={toast.text} onend={() => ontoastend?.(toast.id)} />
        </div>
    {/each}
</div>

<style>
    .block {
        position: relative;
        overflow: hidden; /* sticks never show outside their block */
        width: 136px; /* 128px art area (2x the 64px sprites) + 2 * 4px border, border-box. Keep in sync with ShopItem */
        height: 136px;
        background-color: white;
        border: 4px groove gray;
        cursor: grab;
        user-select: none;
    }

    /* starts just above the figure's head; tweak `top` to fit the art */
    .toast {
        position: absolute;
        top: 30%;
        transform: translateX(-50%);
        z-index: 1;
    }
</style>
