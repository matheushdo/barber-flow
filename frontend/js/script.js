const API = "http://localhost:3000";


// ================= BOTÕES =================

const botao = document.querySelectorAll(".btn");


botao.forEach(function (button) {

    button.addEventListener("click", function () {

        alert("Obrigado pelo contato! Em breve entraremos em contato.");

    });

});




// ================= BUSCAR SERVIÇOS =================

fetch(`${API}/servicos`)

    .then(resposta => resposta.json())

    .then(servicos => {


        console.log("Serviços:", servicos);


        const select = document.getElementById("servicoAgendamento");


        if (select) {


            servicos.forEach(servico => {


                select.innerHTML += `

                <option value="${servico.id}">
                    ${servico.nome} - R$ ${servico.preco}
                </option>

            `;


            });


        }


    })

    .catch(erro => {

        console.log("Erro ao buscar serviços:", erro);

    });





// ================= FORMULÁRIO DE AGENDAMENTO =================


const formularioAgendamento =
    document.getElementById("formAgendamento");



if (formularioAgendamento) {


    formularioAgendamento.addEventListener("submit", function (event) {


        event.preventDefault();



        const usuario = JSON.parse(
            localStorage.getItem("usuario")
        );



        if (!usuario) {


            alert("Faça login para agendar um horário.");

            window.location.href = "login.html";

            return;


        }



        const agendamento = {


            usuario_id: usuario.id,


            servico_id:
                document.getElementById("servicoAgendamento").value,


            data:
                document.getElementById("dataAgendamento").value,


            horario:
                document.getElementById("horarioAgendamento").value


        };




        fetch(`${API}/agendamentos`, {


            method: "POST",


            headers: {


                "Content-Type": "application/json"


            },


            body: JSON.stringify(agendamento)


        })


            .then(resposta => resposta.json())


            .then(resultado => {


                if (resultado.erro) {


                    alert(resultado.erro);

                    return;


                }



                alert(resultado.mensagem);


                console.log(resultado);



            })


            .catch(erro => {


                console.log(
                    "Erro ao realizar agendamento:",
                    erro
                );


            });



    });


}





// ================= USUÁRIO LOGADO NO MENU =================

const usuario = JSON.parse(localStorage.getItem("usuario"));

const loginLink = document.getElementById("loginLink");

const adminLink = document.getElementById("adminLink");

const logoutLink = document.getElementById("logoutLink");


if (usuario) {

    loginLink.innerHTML = `Olá, ${usuario.nome} 👋`;

    loginLink.href = "#";

    if (logoutLink) {

        logoutLink.style.display = "inline-block";

    }

    if (usuario.tipo === "admin" && adminLink) {

        adminLink.style.display = "inline-block";

    }

}


if (logoutLink) {

    logoutLink.addEventListener("click", function (e) {

        e.preventDefault();

        localStorage.removeItem("usuario");

        window.location.href = "login.html";

    });

}




// ================= EFEITO MOUSE =================


document.addEventListener("mousemove", (e) => {


    document.body.style.setProperty(
        "--mouse-x",
        e.clientX + "px"
    );


    document.body.style.setProperty(
        "--mouse-y",
        e.clientY + "px"
    );


});