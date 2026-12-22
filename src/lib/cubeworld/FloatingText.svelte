<script lang="ts">
    // Floats upward and fades out, then calls `onend` so the owner can remove it.
    // Position it with a wrapper (e.g. absolutely inside a relative container).
    let { text, onend }: { text: string; onend?: () => void } = $props()
</script>

<span class="floating-text" onanimationend={onend}>{text}</span>

<style>
    .floating-text {
        display: inline-block;
        font-family: monospace;
        font-size: 10px;
        white-space: nowrap;
        pointer-events: none;
        animation: float-up 1s ease-out forwards;
    }

    @keyframes float-up {
        from {
            transform: translateY(0);
            opacity: 1;
        }
        to {
            transform: translateY(-24px);
            opacity: 0;
        }
    }
</style>
