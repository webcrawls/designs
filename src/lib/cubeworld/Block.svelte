<script lang="ts">
    // Shell shared by every placed block: frame, dragging, clipping, sticks, floating text.
    // What the block looks like comes from its type's view (views/index.ts).
    import { widthOf, type BlockState, type DragPayload } from './blocks'
    import StickView from './Stick.svelte'
    import FloatingText from './FloatingText.svelte'
    import { BLOCK_VIEWS } from './views'
    import type { Stick } from './sticks'
    import type { Game, Toast } from './game.svelte'

    let {
        game,
        block,
        sticks = [],
        toasts = [],
        ontoastend
    }: {
        game: Game
        block: BlockState
        sticks?: Stick[]
        toasts?: Toast[]
        ontoastend?: (id: string) => void
    } = $props()

    let view = $derived(BLOCK_VIEWS[block.type])
    /** in cells */
    let width = $derived(widthOf(block.type))
    let effect = $derived(game.dragEffect(block.id))

    function ondragstart(e: DragEvent & { currentTarget: HTMLElement }) {
        if (!e.dataTransfer) return
        const box = e.currentTarget.getBoundingClientRect()
        const grab = Math.min(width - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * width)))
        const payload: DragPayload = { type: block.type, id: block.id, grab }
        e.dataTransfer.setData('text/plain', JSON.stringify(payload))
        e.dataTransfer.effectAllowed = 'move'
        game.dragging = payload
    }
</script>

<div
    class='block'
    class:hurt={effect === 'hurt'}
    class:help={effect === 'help'}
    style:width="{width * 140 - 4}px"
    draggable='true'
    role='button'
    tabindex='0'
    {ondragstart}
    ondragend={() => game.endDrag()}
>
    <view.component {game} {block} {sticks} />
    {#each sticks as stick (stick.id)}
        {#if view.showStick?.(stick) ?? true}
            <StickView {stick} blockType={block.type} />
        {/if}
    {/each}
    {#each toasts as toast (toast.id)}
        <div class="toast" style:left="{(toast.x / width) * 100}%">
            <FloatingText text={toast.text} onend={() => ontoastend?.(toast.id)} />
        </div>
    {/each}
</div>

<style>
    .block {
        position: relative;
        overflow: hidden; /* sticks never show outside their block */
        /* 128px art area (2x the 64px sprites) + 2 * 4px border, border-box. Keep in sync with ShopItem.
           Width is set above: 136px, plus a 140px grid track per extra cell */
        height: 136px;
        background-color: white;
        border: 4px groove gray;
        cursor: grab;
        user-select: none;
    }

    /* the block being dragged would lower this one's output */
    .block.hurt {
        border: 4px solid red;
    }

    /* ...or raise it */
    .block.help {
        border: 4px solid limegreen;
    }

    /* starts just above the figure's head; tweak `top` to fit the art */
    .toast {
        position: absolute;
        top: 30%;
        transform: translateX(-50%);
        z-index: 1;
    }
</style>
