<script lang="ts">
    // Placeholder layer: lines of text, until there's art.
    // `transparent` drops the white background so it can sit on top of art layers.
    let { lines, transparent = false }: { lines: string[]; transparent?: boolean } = $props()
</script>

<div class="layer" class:transparent>
    {#each lines as line}
        <div>{line}</div>
    {/each}
</div>

<style>
    .layer {
        position: absolute;
        inset: 0;
        padding: 4px;
        background: white;
        color: black;
        font-family: monospace;
        font-size: 10px;
    }

    .layer.transparent {
        background: none;
    }
</style>
