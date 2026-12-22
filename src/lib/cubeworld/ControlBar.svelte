<script lang="ts">
    // Dev/testing controls. Add buttons freely.
    import type { Game } from './game.svelte'

    let { game }: { game: Game } = $props()
</script>

<div class="control-bar">
    <button onclick={() => (game.coins += 100)}>+100 coins</button>
    <button onclick={() => (game.coins += 1000)}>+1000 coins</button>
    <button onclick={() => game.startAllEvents()}>start events</button>
</div>

<style>
    .control-bar {
        display: flex;
        gap: 0.5rem;
        padding: 0.25rem 0.5rem;
        border: 4px groove black;
        background: white;
        font-family: monospace;
    }

    .control-bar button {
        font-family: monospace;
    }
</style>
