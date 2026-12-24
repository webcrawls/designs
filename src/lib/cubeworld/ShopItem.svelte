<script lang="ts">
    // A block in the shop: icon (the drag source, so only it shows while dragging) + price badge.
    import type { BlockType, DragPayload } from './blocks'
    import { BLOCK_TYPES } from './blocks'
    import { BLOCK_VIEWS } from './views'
    import type { Game } from './game.svelte'

    let {
        game,
        type,
        price,
        freeLeft = 0,
        disabled = false
    }: {
        game: Game
        type: BlockType
        price: number
        /** free ones left (shown instead of the price) */
        freeLeft?: number
        /** can't afford */
        disabled?: boolean
    } = $props()

    let icon = $derived(BLOCK_VIEWS[type].shop)

    function ondragstart(e: DragEvent) {
        if (disabled) return e.preventDefault()
        if (!e.dataTransfer) return
        const payload: DragPayload = { type }
        e.dataTransfer.setData('text/plain', JSON.stringify(payload))
        e.dataTransfer.effectAllowed = 'copy'
        game.dragging = payload
    }
</script>

<div class="shop-item" class:disabled>
    <div
        class="icon"
        draggable={!disabled}
        role="button"
        tabindex="0"
        aria-disabled={disabled}
        {ondragstart}
        ondragend={() => game.endDrag()}
    >
        {#if 'sprite' in icon}
            <img src={icon.sprite} alt={BLOCK_TYPES[type].name} draggable="false" />
        {:else}
            <div class="text">{icon.text}</div>
        {/if}
    </div>
    <div class="price">
        {#if freeLeft > 0}
            {freeLeft}
        {:else}
            <span class="coin"></span>{price}
        {/if}
    </div>
</div>

<style>
    .shop-item {
        position: relative;
    }

    .shop-item.disabled {
        filter: grayscale(1);
        opacity: 0.5;
    }

    /* same size/frame as a placed block (Block.svelte); always square, wide art is scaled down to fit */
    .icon {
        width: 136px;
        height: 136px;
        background-color: white;
        border: 4px groove gray;
        cursor: grab;
        user-select: none;
    }

    .disabled .icon {
        cursor: not-allowed;
    }

    .icon img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        image-rendering: pixelated;
    }

    .text {
        display: grid;
        place-items: center;
        width: 100%;
        height: 100%;
        color: black;
        font-family: monospace;
    }

    .price {
        position: absolute;
        right: 6px;
        bottom: 6px;
        pointer-events: none; /* drags go to the icon underneath */
        display: flex;
        align-items: center;
        gap: 3px;
        padding: 0 4px;
        border: 3px groove black;
        background: white;
        color: black;
        font-family: monospace;
        font-size: 12px;
    }

    /* placeholder coin icon until there's art for it */
    .coin {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: gold;
        border: 1px solid darkgoldenrod;
    }
</style>
