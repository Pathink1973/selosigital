import { useEffect, useRef, useState } from 'react';

// Leitor de QR pela camara, todo local no browser. Nenhuma imagem sai do
// aparelho. Usa BarcodeDetector quando o navegador o oferece e jsQR como
// alternativa, por exemplo no Safari do iPhone.

interface Props {
  onCodigo: (texto: string) => void;
  onCancelar: () => void;
}

type Estado = 'explicacao' | 'a-ler' | 'erro';

interface DetetorNativo {
  detect: (fonte: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

// No atalho instalado do iPhone, o iOS pode recusar a camara ao vivo sem
// pedido nenhum, embora no Safari funcione. Nesse caso a fotografia do QR
// passa a ser o caminho principal.
function iosEmAtalho(): boolean {
  const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/i.test(ua)
    || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  if (!ios) return false;
  return window.matchMedia('(display-mode: standalone)').matches
    || (navigator as unknown as { standalone?: boolean }).standalone === true;
}

export default function LeitorQR({ onCodigo, onCancelar }: Props) {
  const [estado, setEstado] = useState<Estado>('explicacao');
  const [erro, setErro] = useState('');
  const [detalheErro, setDetalheErro] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef(0);
  const terminadoRef = useRef(false);
  const emAtalho = iosEmAtalho();

  const parar = () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((faixa) => faixa.stop());
    streamRef.current = null;
  };

  useEffect(() => () => {
    terminadoRef.current = true;
    parar();
  }, []);

  const concluir = (texto: string) => {
    if (terminadoRef.current) return;
    terminadoRef.current = true;
    parar();
    onCodigo(texto);
  };

  const falhar = (mensagem: string, detalhe = '') => {
    parar();
    setErro(mensagem);
    setDetalheErro(detalhe);
    setEstado('erro');
  };

  const comecar = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      falhar('Não conseguimos abrir a câmara aqui. Podes tirar uma fotografia do QR ou escrever o código do cliente.');
      return;
    }
    const pedido = navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    }).catch(async (e: unknown) => {
      const nome = e instanceof DOMException ? e.name : '';
      if (nome === 'OverconstrainedError' || nome === 'NotFoundError') {
        return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      throw e;
    });
    setEstado('a-ler');
    let stream: MediaStream;
    try {
      stream = await pedido;
    } catch (e) {
      const nome = e instanceof DOMException ? e.name : '';
      if (nome === 'NotAllowedError' || nome === 'SecurityError') {
        falhar(
          'Não conseguimos abrir a câmara aqui. Podes tirar uma fotografia do QR ou escrever o código do cliente.',
          'Se quiseres tentar outra vez, confirma a permissão da câmara nas Definições do iPhone, para esta app ou para o Safari.',
        );
      } else if (nome === 'NotFoundError' || nome === 'OverconstrainedError') {
        falhar('Não encontrámos uma câmara neste aparelho. Podes escrever o código do cliente.');
      } else {
        falhar('Não conseguimos abrir a câmara aqui. Podes tirar uma fotografia do QR ou escrever o código do cliente.');
      }
      return;
    }
    if (terminadoRef.current) {
      stream.getTracks().forEach((faixa) => faixa.stop());
      return;
    }
    streamRef.current = stream;
    const video = videoRef.current;
    if (!video) { falhar('Não conseguimos abrir a câmara aqui. Podes tirar uma fotografia do QR ou escrever o código do cliente.'); return; }
    video.srcObject = stream;
    video.muted = true;
    try {
      await video.play();
    } catch {
      falhar('Não conseguimos abrir a câmara aqui. Podes tirar uma fotografia do QR ou escrever o código do cliente.');
      return;
    }

    // Detetor nativo quando existe, jsQR local nos restantes navegadores.
    let detetor: DetetorNativo | null = null;
    const janela = window as unknown as {
      BarcodeDetector?: new (opcoes: { formats: string[] }) => DetetorNativo;
    };
    if (janela.BarcodeDetector) {
      try {
        detetor = new janela.BarcodeDetector({ formats: ['qr_code'] });
      } catch {
        detetor = null;
      }
    }
    const jsQR = detetor ? null : (await import('jsqr')).default;
    const tela = document.createElement('canvas');
    const contexto = tela.getContext('2d', { willReadFrequently: true });
    let ultimaLeitura = 0;

    const ciclo = async (agora: number) => {
      if (terminadoRef.current) return;
      if (agora - ultimaLeitura > 140 && video.readyState >= 2 && video.videoWidth > 0) {
        ultimaLeitura = agora;
        try {
          if (detetor) {
            const codigos = await detetor.detect(video);
            const valor = codigos.find((c) => c.rawValue)?.rawValue;
            if (valor) { concluir(valor); return; }
          } else if (jsQR && contexto) {
            const largura = Math.min(video.videoWidth, 720);
            const altura = Math.round((video.videoHeight / video.videoWidth) * largura);
            tela.width = largura;
            tela.height = altura;
            contexto.drawImage(video, 0, 0, largura, altura);
            const imagem = contexto.getImageData(0, 0, largura, altura);
            const resultado = jsQR(imagem.data, largura, altura, { inversionAttempts: 'attemptBoth' });
            if (resultado?.data) { concluir(resultado.data); return; }
          }
        } catch {
          // Um fotograma falhado nao interrompe a leitura.
        }
      }
      if (!terminadoRef.current) rafRef.current = requestAnimationFrame(ciclo);
    };
    rafRef.current = requestAnimationFrame(ciclo);
  };

  const lerFoto = async (ficheiro: File | undefined) => {
    if (!ficheiro) return;
    try {
      const jsQR = (await import('jsqr')).default;
      const url = URL.createObjectURL(ficheiro);
      try {
        const imagem = await new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error('imagem'));
          img.src = url;
        });
        for (const limite of [1600, 1000, 640]) {
          const escala = Math.min(1, limite / Math.max(imagem.naturalWidth, imagem.naturalHeight));
          const largura = Math.max(1, Math.round(imagem.naturalWidth * escala));
          const altura = Math.max(1, Math.round(imagem.naturalHeight * escala));
          const tela = document.createElement('canvas');
          tela.width = largura;
          tela.height = altura;
          const contexto = tela.getContext('2d', { willReadFrequently: true });
          if (!contexto) continue;
          contexto.drawImage(imagem, 0, 0, largura, altura);
          const dados = contexto.getImageData(0, 0, largura, altura);
          const resultado = jsQR(dados.data, largura, altura, { inversionAttempts: 'attemptBoth' });
          if (resultado?.data) { concluir(resultado.data); return; }
        }
        falhar('Não conseguimos ler um QR nessa fotografia. Tira outra mais perto e com boa luz, ou escreve o código do cliente.');
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch {
      falhar('Não conseguimos abrir essa fotografia. Tenta outra, ou escreve o código do cliente.');
    }
  };

  const botaoFoto = (
    <label className="botao secundario" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', minHeight: 44 }}>
      Tirar foto do QR ou escolher imagem
      <input type="file" accept="image/*" capture="environment" style={{ display: 'none' }}
        onChange={(e) => { void lerFoto(e.target.files?.[0]); e.target.value = ''; }} />
    </label>
  );

  const botaoFotoPrincipal = (
    <label className="botao laranja" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', minHeight: 56 }}>
      Tirar foto do QR
      <input type="file" accept="image/*" capture="environment" style={{ display: 'none' }}
        onChange={(e) => { void lerFoto(e.target.files?.[0]); e.target.value = ''; }} />
    </label>
  );

  const cancelar = () => {
    terminadoRef.current = true;
    parar();
    onCancelar();
  };

  return (
    <div className="leitor-qr">
      {estado === 'explicacao' && (emAtalho ? (
        <>
          <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
            No atalho do iPhone, a leitura ao vivo não abre. Tira uma fotografia
            do QR do cliente e o selo entra da mesma maneira. Também podes
            escrever o código à mão, aqui em baixo.
          </p>
          <div className="acoes">
            {botaoFotoPrincipal}
            <button className="botao secundario" type="button" onClick={comecar}>Tentar câmara ao vivo</button>
            <button className="botao secundario" type="button" onClick={cancelar}>Cancelar</button>
          </div>
        </>
      ) : (
        <>
          <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
            Aponta a câmara ao QR que o cliente mostra. A leitura fica neste aparelho.
          </p>
          <div className="acoes">
            <button className="botao laranja" type="button" onClick={comecar}>Abrir câmara e ler</button>
            {botaoFoto}
            <button className="botao secundario" type="button" onClick={cancelar}>Cancelar</button>
          </div>
        </>
      ))}
      <div className="leitor-video-caixa" style={{ display: estado === 'a-ler' ? undefined : 'none' }}>
        <video ref={videoRef} className="leitor-video" playsInline muted autoPlay aria-label="Câmara a ler o QR do cliente" />
        <div className="leitor-moldura" aria-hidden="true" />
      </div>
      {estado === 'a-ler' && (
        <>
          <p style={{ color: 'var(--suave)', lineHeight: 1.55 }} role="status">
            A ler. Centra o QR do cliente dentro da moldura.
          </p>
          <button className="botao secundario" type="button" onClick={cancelar}>Cancelar leitura</button>
        </>
      )}
      {estado === 'erro' && (
        <>
          <div className="aviso erro" role="alert">
            <p style={{ margin: 0 }}>{erro}</p>
            {detalheErro && <p className="erro-detalhe">{detalheErro}</p>}
          </div>
          <div className="acoes">
            {botaoFoto}
            <button className="botao secundario" type="button" onClick={() => { terminadoRef.current = false; setEstado('explicacao'); }}>
              Tentar outra vez
            </button>
            <button className="botao secundario" type="button" onClick={cancelar}>Fechar</button>
          </div>
        </>
      )}
    </div>
  );
}
