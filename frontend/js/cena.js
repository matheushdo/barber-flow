// Abertura da página inicial: quadros de vídeo desenhados conforme a rolagem.
// Cada troca de cena é um corte em curva, o mesmo da logo.

const CENAS = [
    { nome: "cadeira", quadros: 48, de: 0, ate: 0.29 },
    { nome: "corte", quadros: 44, de: 0.29, ate: 0.54 },
    { nome: "barba", quadros: 48, de: 0.54, ate: 0.79 },
    { nome: "hora", quadros: 36, de: 0.79, ate: 1 }
];
const CORTE = 0.032;
const ANTES = 5;
const DEPOIS = 9;

const filme = document.querySelector("#filme");
const palco = filme.querySelector(".palco");
const canvas = palco.querySelector("canvas");
const pincel = canvas.getContext("2d", { alpha: true });
const linha = palco.querySelector(".palco-linha i");
const falas = [...palco.querySelectorAll(".fala")].map((elemento) => ({
    elemento, de: Number(elemento.dataset.de), ate: Number(elemento.dataset.ate)
}));
const topo = document.querySelector(".topo");
const limitar = (valor) => Math.min(1, Math.max(0, valor));
const suave = (valor) => valor * valor * (3 - 2 * valor);

const parado = matchMedia("(prefers-reduced-motion: reduce)").matches || navigator.connection?.saveData;

let quadros = [];
let retrato = null;
let sombras = [];
let versao = 0;
let alvo = 0;
let posicao = 0;
let rodando = false;
let pendente = true;

const progresso = () => {
    const altura = filme.offsetHeight - palco.offsetHeight;
    return altura > 0 ? limitar(-filme.getBoundingClientRect().top / altura) : 0;
};

// Monta a lista de quadros do formato atual: em pé (celular) ou deitado.
function preparar() {
    const emPe = innerWidth / innerHeight < 0.8;
    if (emPe === retrato) return;
    retrato = emPe;
    versao += 1;
    for (const quadro of quadros) quadro.imagem?.close();
    quadros = CENAS.flatMap((cena, indice) => {
        const total = emPe ? cena.quadros / 2 : cena.quadros;
        cena.inicio = CENAS.slice(0, indice).reduce((soma, outra) => soma + (emPe ? outra.quadros / 2 : outra.quadros), 0);
        cena.total = total;
        return Array.from({ length: total }, (_, i) => ({
            endereco: `/imagens/abertura/${emPe ? "m-" : ""}${cena.nome}-${String(i + 1).padStart(2, "0")}.webp`,
            arquivo: null, imagem: null, abrindo: false
        }));
    });
    baixar(versao);
}

// Primeiro um quadro a cada oito, para a cena inteira existir cedo; depois o resto.
async function baixar(minha) {
    const ordem = [
        ...quadros.filter((_, i) => i % 8 === 0),
        ...quadros.filter((_, i) => i % 8 === 4),
        ...quadros.filter((_, i) => i % 4 !== 0)
    ];
    const trabalhar = async () => {
        while (ordem.length && minha === versao) {
            const quadro = ordem.shift();
            try {
                const resposta = await fetch(quadro.endereco);
                if (resposta.ok) quadro.arquivo = await resposta.blob();
                pedirDesenho();
            } catch { /* sem este quadro, usa o vizinho */ }
        }
    };
    await Promise.all(Array.from({ length: 6 }, trabalhar));
}

// Só os quadros próximos ficam abertos na memória.
function abrirPerto(centro) {
    quadros.forEach((quadro, i) => {
        const perto = i >= centro - ANTES && i <= centro + DEPOIS;
        if (!perto && quadro.imagem && Math.abs(i - centro) > ANTES + DEPOIS) {
            quadro.imagem.close();
            quadro.imagem = null;
        }
        if (perto && quadro.arquivo && !quadro.imagem && !quadro.abrindo) {
            quadro.abrindo = true;
            const minha = versao;
            createImageBitmap(quadro.arquivo).then((imagem) => {
                quadro.abrindo = false;
                if (minha !== versao) { imagem.close(); return; }
                quadro.imagem = imagem;
                pedirDesenho();
            }, () => { quadro.abrindo = false; });
        }
    });
}

function imagemDe(cena, p) {
    const parte = limitar((p - (cena.de - CORTE)) / (cena.ate - cena.de + 2 * CORTE));
    const exato = cena.inicio + Math.round(parte * (cena.total - 1));
    abrirPerto(exato);
    for (let d = 0; d < cena.total; d += 1) {
        for (const i of [exato - d, exato + d]) {
            if (i >= cena.inicio && i < cena.inicio + cena.total && quadros[i].imagem) return [quadros[i].imagem, parte];
        }
    }
    return null;
}

function pintar(cena, p) {
    const achada = imagemDe(cena, p);
    if (!achada) return false;
    const [imagem, parte] = achada;
    const { width: w, height: h } = canvas;
    const escala = Math.max(w / imagem.width, h / imagem.height) * (1.07 - 0.07 * parte);
    const largura = imagem.width * escala;
    const altura = imagem.height * escala;
    pincel.drawImage(imagem, (w - largura) / 2, (h - altura) / 2, largura, altura);
    for (const sombra of sombras) {
        pincel.fillStyle = sombra;
        pincel.fillRect(0, 0, w, h);
    }
    return true;
}

// Escurece a imagem para o texto ler bem. Fica no canvas para não cobrir a faixa do corte.
function criarSombras() {
    const { width: w, height: h } = canvas;
    const criar = (x, y, paradas) => {
        const gradiente = pincel.createLinearGradient(0, h, x, y);
        for (const [onde, forca] of paradas) gradiente.addColorStop(onde, `rgb(7 11 24 / ${forca})`);
        return gradiente;
    };
    sombras = retrato
        ? [criar(0, 0, [[0, 0.95], [0.14, 0.9], [0.52, 0.4], [0.72, 0], [0.88, 0], [1, 0.6]])]
        : [criar(0, 0, [[0, 0.85], [0.5, 0.12], [0.8, 0.1], [1, 0.6]]), criar(w, h, [[0, 0.45], [0.55, 0], [1, 0]])];
}

// Curva da logo, de baixo à esquerda para cima à direita, atravessando a tela.
function curva(x, w, h, fechar) {
    const inclina = Math.max(w * 0.2, h * 0.24);
    pincel.beginPath();
    pincel.moveTo(x - inclina * 1.12, h * 1.08);
    pincel.quadraticCurveTo(x - inclina * 0.1, h * 0.62, x + inclina * 1.12, -h * 0.08);
    if (fechar) {
        pincel.lineTo(-w, -h * 0.08);
        pincel.lineTo(-w, h * 1.08);
        pincel.closePath();
    }
}

function desenhar(p) {
    const { width: w, height: h } = canvas;
    const indice = CENAS.findIndex((cena) => p < cena.ate);
    const atual = CENAS[indice === -1 ? CENAS.length - 1 : indice];
    const ordem = CENAS.indexOf(atual);
    const entrando = p > atual.ate - CORTE && CENAS[ordem + 1];
    const saindo = p < atual.de + CORTE && CENAS[ordem - 1];
    const antes = saindo || atual;
    const depois = entrando || (saindo ? atual : null);

    pintar(antes, p);
    if (!depois) return;

    const q = suave(limitar((p - (depois.de - CORTE)) / (2 * CORTE)));
    const folga = Math.max(w * 0.2, h * 0.24) * 1.2;
    const x = -folga + (w + 2 * folga) * q;
    const faixa = Math.max(w, h) * 0.035;

    pincel.save();
    curva(x, w, h, true);
    pincel.clip();
    pintar(depois, p);
    pincel.restore();
    curva(x, w, h);
    pincel.lineWidth = faixa;
    pincel.strokeStyle = "#2b7bff";
    pincel.stroke();
    curva(x + faixa * 1.35, w, h);
    pincel.lineWidth = faixa * 0.55;
    pincel.strokeStyle = "#ffffff";
    pincel.stroke();
}

function moverFalas(p) {
    for (const { elemento, de, ate } of falas) {
        const entrada = de === 0 ? 1 : suave(limitar((p - de) / 0.055));
        const saida = suave(limitar((p - ate) / 0.05));
        const some = entrada * (1 - saida) < 0.01;
        elemento.style.setProperty("--e", entrada.toFixed(3));
        elemento.style.setProperty("--s", saida.toFixed(3));
        elemento.style.visibility = some ? "hidden" : "visible";
    }
    linha.style.transform = `scaleX(${p.toFixed(4)})`;
}

function pedirDesenho() {
    pendente = true;
    if (rodando) return;
    rodando = true;
    requestAnimationFrame(quadroDeTela);
}

function quadroDeTela() {
    const distancia = alvo - posicao;
    posicao = Math.abs(distancia) < 0.0004 ? alvo : posicao + distancia * 0.16;
    if (pendente || posicao !== alvo) {
        pendente = false;
        desenhar(posicao);
        moverFalas(posicao);
    }
    if (posicao !== alvo || pendente) requestAnimationFrame(quadroDeTela);
    else rodando = false;
}

function medir() {
    const densidade = Math.min(devicePixelRatio || 1, 1.5, 1920 / Math.max(palco.clientWidth, 1));
    canvas.width = Math.round(palco.clientWidth * densidade);
    canvas.height = Math.round(palco.clientHeight * densidade);
    preparar();
    criarSombras();
    pedirDesenho();
}

// O topo é transparente enquanto a cena ocupa a tela.
function vestirTopo() {
    const noFilme = filme.getBoundingClientRect().bottom > topo.offsetHeight;
    topo.classList.toggle("no-filme", noFilme);
    topo.classList.toggle("escuro", noFilme);
    document.body.classList.toggle("passou-filme", !noFilme);
}

addEventListener("scroll", vestirTopo, { passive: true });
addEventListener("resize", vestirTopo);
vestirTopo();

if (!parado) {
    filme.classList.add("vivo");
    posicao = alvo = progresso();
    moverFalas(posicao);
    vestirTopo();
    addEventListener("scroll", () => {
        const novo = progresso();
        if (novo === alvo) return;
        alvo = novo;
        pedirDesenho();
    }, { passive: true });

    const comecar = () => {
        let espera;
        medir();
        addEventListener("resize", () => {
            clearTimeout(espera);
            espera = setTimeout(medir, 120);
        });
    };
    if (document.readyState === "complete") comecar();
    else addEventListener("load", comecar);
}
