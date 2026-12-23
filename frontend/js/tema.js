// Carregado antes da página aparecer, para o tema certo valer desde o primeiro quadro.
(() => {
    const raiz = document.documentElement;
    const sistema = matchMedia("(prefers-color-scheme: dark)");
    const guardado = () => {
        try { return localStorage.getItem("tema"); } catch { return null; }
    };

    function aplicar() {
        const tema = guardado() || (sistema.matches ? "escuro" : "claro");
        raiz.dataset.tema = tema;
        const cor = document.querySelector("meta[name=theme-color]");
        if (cor) cor.content = tema === "escuro" ? "#0c0c0e" : "#f4f4f6";
    }

    raiz.classList.add("js");
    aplicar();
    sistema.addEventListener("change", aplicar);
    addEventListener("storage", (evento) => {
        if (evento.key === "tema") aplicar();
    });

    window.trocarTema = () => {
        const novo = raiz.dataset.tema === "escuro" ? "claro" : "escuro";
        const trocar = () => {
            try { localStorage.setItem("tema", novo); } catch { /* sem armazenamento, vale só nesta página */ }
            aplicar();
            if (guardado() !== novo) raiz.dataset.tema = novo;
        };

        if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
            trocar();
            return;
        }
        raiz.classList.add("trocando-tema");
        document.startViewTransition(trocar).finished.finally(() => raiz.classList.remove("trocando-tema"));
    };
})();
