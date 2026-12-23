import { ambiente } from "../config/ambiente.js";

// Trocável nos testes, que não enviam e-mail de verdade.
export const correio = {
    disponivel: () => Boolean(ambiente.email.usuario && ambiente.email.senha),
    enviarCodigo
};

async function criarTransporte() {
    // Carregado só no uso: a maioria dos pedidos não envia e-mail.
    const { default: nodemailer } = await import("nodemailer");
    const { usuario, senha } = ambiente.email;
    return nodemailer.createTransport({ service: "gmail", auth: { user: usuario, pass: senha } });
}

async function enviarCodigo(destinatario, codigo) {
    const transporte = await criarTransporte();

    return transporte.sendMail({
        from: `"Barbearia Black Blue" <${ambiente.email.usuario}>`,
        to: destinatario,
        subject: `${codigo} é o seu código para trocar a senha`,
        text: `Seu código é ${codigo}. Ele vale por 15 minutos.\n\n`
            + "Se você não pediu para trocar a senha, ignore este e-mail.",
        html: `
            <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#10162b">
                <p style="background:#1d3fa6;color:#fff;font-size:22px;font-weight:bold;padding:20px 24px;margin:0">
                    Barbearia Black Blue
                </p>
                <div style="padding:24px;border:1px solid #d5dae6;border-top:0">
                    <p style="margin-top:0">Use este código para criar uma nova senha:</p>
                    <p style="font-size:34px;font-weight:bold;letter-spacing:6px;margin:24px 0">${codigo}</p>
                    <p>Ele vale por 15 minutos.</p>
                    <p style="color:#535c75;margin-bottom:0">
                        Se você não pediu para trocar a senha, ignore este e-mail.
                    </p>
                </div>
            </div>`
    });
}
