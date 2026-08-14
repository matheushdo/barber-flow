// ============================================================
// FEEDBACK VISUAL
// ============================================================

function mostrarFeedback(
    titulo,
    mensagem,
    sucesso = true,
    destino = null
) {

    // Remove feedback anterior
    const anterior =
        document.querySelector(".feedback-overlay");

    if (anterior) {
        anterior.remove();
    }


    // Cria overlay
    const overlay =
        document.createElement("div");

    overlay.className =
        `feedback-overlay ${sucesso ? "" : "feedback-erro"}`;


    // Conteúdo
    overlay.innerHTML = `

        <div class="feedback-box">

            <div class="feedback-check"></div>

            <h2>
                ${titulo}
            </h2>

            <p>
                ${mensagem}
            </p>

        </div>

    `;


    document.body.appendChild(overlay);


    // Ativa animação
    requestAnimationFrame(() => {

        overlay.classList.add("ativo");

    });


    // Redirecionamento
    if (destino) {

        setTimeout(() => {

            window.location.href = destino;

        }, 1800);

    } else {

        // Remove o feedback automaticamente
        setTimeout(() => {

            overlay.classList.remove("ativo");

            setTimeout(() => {

                overlay.remove();

            }, 400);

        }, 3000);

    }

}