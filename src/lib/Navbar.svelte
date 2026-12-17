<script lang="ts">
    const { title } = $props();
</script>

<div class="nav-wrapper">
    <nav>
        <p>{title}</p>
        <p>>>></p>
        <a href="/">[back]</a>
    </nav>
</div>

<style>
    .nav-wrapper {
        position: absolute;
        top: 0;
        left: 0;

        width: 100%;
        height: 50px;
        z-index: 1;
    }
    nav {
        margin: 1rem;
        padding: 0.25rem;

        font-family: monospace;

        color: white;
        background-color: black;
        border: double purple 4px;

        display: flex;
        gap: 1rem;

        opacity: 0.2;
    }

    nav:hover {
        opacity: 1;
    }

    nav p {
        margin: 0; padding: 0;
    }
</style>
