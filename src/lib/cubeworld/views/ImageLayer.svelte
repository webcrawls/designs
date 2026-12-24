<script lang="ts">
    // One full-size image layer. Stack several in a view; later ones draw on top.
    let { src, alt = '' }: { src: string; alt?: string } = $props()
</script>

<img class="layer" {src} {alt} draggable="false" />

<style>
    .layer {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: contain; /* wide blocks are a few px wider than their art: center it, don't stretch it */
        image-rendering: pixelated;
    }
</style>
