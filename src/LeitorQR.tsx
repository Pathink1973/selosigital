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

export default function LeitorQR({ onCodigo, onCancelar }: Props) {
  const [estado, setEstado] = useState<Estado>('explicacao');
  const [erro, setErro] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef(0);
  const terminadoRef = useRef(false);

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

  const falhar = (mensagem: string) => {
    parar();
    setErro(mensagem);
    setEstado('erro');
  };

  const comecar = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      falhar('Este navegador não permite usar a câmara aqui. Escreve o código do cliente à mão.');
      return;
    }
    setEstado('a-ler');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
    } catch (e) {
      const nome = e instanceof DOMException ? e.name : '';
      if (nome === 'NotAllowedError' || nome === 'SecurityError') {
        falhar('A câmara foi recusada. Permite o acesso à câmara nas definições do navegador, ou escreve o código do cliente à mão.');
      } else if (nome === 'NotFoundError' || nome === 'OverconstrainedError') {
        falhar('Não encontrámos uma câmara neste aparelho. Escreve o código do cliente à mão.');
      } else {
        falhar('Não foi possível abrir a câmara. Tenta outra vez, ou escreve o código do cliente à mão.');
      }
      return;
    }
    if (terminadoRef.current) {
      stream.getTracks().forEach((faixa) => faixa.stop());
      return;
    }
    streamRef.current = stream;
    const video = videoRef.current;
    if (!video) { falhar('Não foi possível mostrar a câmara. Escreve o código do cliente à mão.'); return; }
    video.srcObject = stream;
    try {
      await video.play();
    } catch {
      falhar('Não foi possível mostrar a câmara. Escreve o código do cliente à mão.');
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

  const cancelar = () => {
    terminadoRef.current = true;
    parar();
    onCancelar();
  };

  return (
    <div className="leitor-qr">
      {estado === 'explicacao' && (
        <>
          <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
            A app vai pedir permissão para usar a câmara só para ler o QR do cliente.
            A leitura é feita neste aparelho, nenhuma imagem é enviada para servidor nenhum.
            Aponta a câmara ao QR que o cliente mostra.
          </p>
          <div className="acoes">
            <button className="botao laranja" type="button" onClick={comecar}>Abrir câmara e ler</button>
            <button className="botao secundario" type="button" onClick={cancelar}>Cancelar</button>
          </div>
        </>
      )}
      {estado === 'a-ler' && (
        <>
          <div className="leitor-video-caixa">
            <video ref={videoRef} className="leitor-video" playsInline muted aria-label="Câmara a ler o QR do cliente" />
            <div className="leitor-moldura" aria-hidden="true" />
          </div>
          <p style={{ color: 'var(--suave)', lineHeight: 1.55 }} role="status">
            A ler. Centra o QR do cliente dentro da moldura.
          </p>
          <button className="botao secundario" type="button" onClick={cancelar}>Cancelar leitura</button>
        </>
      )}
      {estado === 'erro' && (
        <>
          <p className="aviso erro" role="alert">{erro}</p>
          <div className="acoes">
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
