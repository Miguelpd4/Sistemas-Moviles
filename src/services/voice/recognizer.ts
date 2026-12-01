import { AppError } from '@/lib/errors';
import { voiceErrorMessage } from '@/lib/voice';

/**
 * Reconocimiento de voz para el botón «Hablar» (#37) con expo-speech-recognition: en Android usa el
 * reconocedor del sistema (el de Google) y en la web, la Web Speech API del navegador.
 */

type Recognizer = (typeof import('expo-speech-recognition'))['ExpoSpeechRecognitionModule'];

/** Lo que tarda como mucho una orden (si no, se para). */
const LISTEN_TIMEOUT_MS = 9000;

let active: Recognizer | null = null;

async function recognizer(): Promise<Recognizer> {
  try {
    // Import diferido: si la app instalada se compiló sin el módulo, se avisa en vez de cerrarse.
    const { ExpoSpeechRecognitionModule } = await import('expo-speech-recognition');
    return ExpoSpeechRecognitionModule;
  } catch (error) {
    throw new AppError('Esta versión de COPI no tiene la voz: hay que volver a compilar la app.', { details: error });
  }
}

/** Escucha una orden y devuelve lo que ha entendido (varias versiones, la más probable primero). */
export async function listenOnce(): Promise<string[]> {
  const rec = await recognizer();
  if (!rec.isRecognitionAvailable()) throw new AppError(voiceErrorMessage('service-not-allowed'));
  const permission = await rec.requestPermissionsAsync();
  if (!permission.granted) throw new AppError(voiceErrorMessage('not-allowed'));

  return new Promise<string[]>((resolve, reject) => {
    let heard: string[] = [];
    let done = false;
    const subscriptions = [
      rec.addListener('result', (event) => {
        heard = event.results.map((result) => result.transcript).filter((text) => text.trim() !== '');
        if (event.isFinal) finish(null);
      }),
      rec.addListener('error', (event) => {
        // Sin voz o cancelada: no es un error, simplemente no hay orden.
        if (event.error === 'no-speech' || event.error === 'speech-timeout' || event.error === 'aborted') finish(null);
        else finish(new AppError(voiceErrorMessage(event.error), { details: event }));
      }),
      rec.addListener('end', () => finish(null)),
    ];
    const timer = setTimeout(() => rec.stop(), LISTEN_TIMEOUT_MS);
    function finish(error: AppError | null) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      subscriptions.forEach((subscription) => subscription.remove());
      active = null;
      if (error) reject(error);
      else resolve(heard);
    }
    try {
      active = rec;
      rec.start({
        lang: 'es-ES',
        interimResults: false,
        maxAlternatives: 5,
        continuous: false,
        contextualStrings: ['salta la canción', 'pausa', 'sigue', 'cuánto falta', 'qué suena', 'qué tiempo hace', 'cuántos somos'],
      });
    } catch (error) {
      finish(new AppError(voiceErrorMessage('unknown'), { details: error }));
    }
  });
}

/** Deja de escuchar (si se vuelve a tocar el botón o se sale de la pantalla). */
export function stopListening(): void {
  try {
    active?.abort();
  } catch {
    // Ya estaba parado.
  }
}
